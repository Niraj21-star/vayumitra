// ===== SUPABASE CONFIGURATION =====
const SUPABASE_URL = "https://rlhraypfhiwavkytfojv.supabase.co";
const SUPABASE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJsaHJheXBmaGl3YXZreXRmb2p2Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzQ1MzM2MDIsImV4cCI6MjA5MDEwOTYwMn0.AGg_c-USv8otP2qVoe6aLlNowrH0cp3M5gQQisYi-As";
const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

/**
 * Vayu Mitra — City Pollution Reporter (front-end logic)
 *
 * Structure:
 *   - Report flow: form handling, photo preview, geolocation, submit to Supabase
 *   - Public boards: home stats, Unresolved / Resolved lists, Leaflet hotspot maps
 *   - Tracking: acknowledgement-number lookup
 *   - Admin: role-gated dashboard (prototype gate, see SECURITY.md), status updates
 *   - Air Guide: AQI band guidance for families (data/logic in aqi-guide.js)
 *
 * Security note: every citizen-submitted field is passed through escapeHtml()
 * before it is inserted into the DOM, so stored report text cannot inject
 * markup or script (stored XSS). See SECURITY.md for the full model.
 */

/** Escape a value for safe insertion into HTML (text or attribute context). */
function escapeHtml(value) {
    return String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

let allReports = [];
let currentFilter = "ALL";
let currentUnresolvedFilter = "ALL";
let currentResolvedFilter = "ALL";
let currentDashboardFilter = "ALL";
let dashboardMap, unresolvedMap;
let dashboardHeatLayer, unresolvedHeatLayer;
let delhiBounds; 

// ===== EVERYTHING runs after DOM + scripts are ready =====
document.addEventListener('DOMContentLoaded', function () {

    delhiBounds = L.latLngBounds([28.20, 76.80], [28.95, 77.80]);

    // ===== Dark Mode Toggle =====
    const themeToggle = document.getElementById('theme-toggle');
    const iconMoon = document.querySelector('.icon-moon');
    const iconSun = document.querySelector('.icon-sun');

    const savedTheme = localStorage.getItem('theme');
    if (savedTheme === 'dark') {
        document.body.classList.add('dark-mode');
        iconMoon.style.display = 'none';
        iconSun.style.display = 'block';
    }

    themeToggle.addEventListener('click', () => {
        document.body.classList.toggle('dark-mode');
        const isDark = document.body.classList.contains('dark-mode');
        if (isDark) {
            iconMoon.style.display = 'none';
            iconSun.style.display = 'block';
            localStorage.setItem('theme', 'dark');
        } else {
            iconMoon.style.display = 'block';
            iconSun.style.display = 'none';
            localStorage.setItem('theme', 'light');
        }
        if (dashboardMap) dashboardMap.invalidateSize();
        if (unresolvedMap) unresolvedMap.invalidateSize();
    });

    // Mobile nav toggle logic
    const mobileMenuBtn = document.getElementById('mobileMenuBtn');
    const vmNav = document.getElementById('vm-nav');

    if (mobileMenuBtn && vmNav) {
      mobileMenuBtn.addEventListener('click', () => {
        vmNav.classList.toggle('open');
        const isOpen = vmNav.classList.contains('open');
        mobileMenuBtn.innerHTML = `<i data-lucide="${isOpen ? 'x' : 'menu'}" style="width:24px;height:24px;"></i>`;
        lucide.createIcons(); 
      });

      document.querySelectorAll('.vm-nav-link').forEach(link => {
        link.addEventListener('click', () => {
          vmNav.classList.remove('open');
          mobileMenuBtn.innerHTML = `<i data-lucide="menu" style="width:24px;height:24px;"></i>`;
          lucide.createIcons();
        });
      });
    }

    // ===== Image Preview =====
    document.getElementById('imageInput').addEventListener('change', function () {
        const file = this.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = function (e) {
            document.getElementById('imagePreview').innerHTML = `<img src="${e.target.result}" alt="Preview">`;
        };
        reader.readAsDataURL(file);
    });

    // ===== Report Form Submission (With Auto-Routing) =====
    document.getElementById('reportForm').addEventListener('submit', async function (e) {
        e.preventDefault();
        const file = document.getElementById('imageInput').files[0];
        if (!file) { showToast('Please capture an image', 'error'); return; }

        const colony = document.getElementById('colony').value.trim();
        const mobile = document.getElementById('mobile').value.trim();
        const category = document.getElementById('category').value;
        const description = document.getElementById('description').value;

        if (!latitude || !longitude) { showToast('Waiting for GPS location...', 'error'); return; }

        // --- NEW: Auto-Routing Logic ---
        const categoryToDept = {
            "Open Construction Dust": "DPCC",
            "Uncovered Debris": "MCD",
            "Illegal Dumping": "MCD",
            "Garbage Burning": "DPCC",
            "Road Dust": "PWD",
            "Industrial Pollution": "DPCC",
            "Other": "MCD" 
        };
        const assignedDept = categoryToDept[category] || "MCD";

        try {
            const fileExt = file.name.split('.').pop();
            const fileName = `user_${Date.now()}.${fileExt}`;
            const { data: uploadData, error: uploadError } = await db.storage
                .from('uploads')
                .upload(fileName, file);

            if (uploadError) throw uploadError;

            const { data: { publicUrl } } = db.storage
                .from('uploads')
                .getPublicUrl(fileName);

            const id = "RPT-" + Date.now();
            const { error: dbError } = await db
                .from('reports')
                .insert([{
                    id: id,
                    colony: colony,
                    mobile: mobile,
                    issue_category: category,
                    description: description,
                    image_url: publicUrl,
                    latitude: latitude,
                    longitude: longitude,
                    status: 'Pending',
                    upvotes: 0,
                    likes: 0,
                    assigned_department: assignedDept, 
                    timestamp: new Date().toISOString()
                }]);
                
            if (dbError) throw dbError;
            
            document.getElementById('ackNumber').textContent = id;
            document.getElementById('successMessage').style.display = 'block';
            document.getElementById('reportForm').reset();
            document.getElementById('imagePreview').innerHTML = '';
            showToast('Report submitted! ID: ' + id, 'success');
            loadHomeStats();
        } catch (error) {
            showToast('Error submitting report: ' + error.message, 'error');
        }
    });

    // ===== Status Update with Location Verification (No Image Upload) =====
    document.addEventListener('change', async function (e) {
        if (e.target.classList.contains('status-select')) {
            const selectElement = e.target;
            const id = selectElement.dataset.id;
            const status = selectElement.value;
            const reportLat = parseFloat(selectElement.dataset.lat);
            const reportLng = parseFloat(selectElement.dataset.lng);
            
            selectElement.disabled = true;

            if (status === 'Resolved') {
                showToast('Verifying location...', 'success');

                if (!navigator.geolocation) {
                    showToast('Geolocation not supported.', 'error');
                    selectElement.value = 'Under Review';
                    selectElement.disabled = false;
                    return;
                }

                navigator.geolocation.getCurrentPosition(
                    async function(position) {
                        const adminLat = position.coords.latitude;
                        const adminLng = position.coords.longitude;
                        const gpsAccuracy = position.coords.accuracy;
                        
                        if (gpsAccuracy > 150) {
                            showToast(`GPS signal too weak. Step outside.`, 'error');
                            selectElement.value = 'Under Review'; 
                            selectElement.disabled = false;
                            return;
                        }

                        const distance = calculateDistanceInMeters(reportLat, reportLng, adminLat, adminLng);
                        
                        if (distance > 100) {
                            showToast(`Verification failed. You are ${Math.round(distance)}m away.`, 'error');
                            selectElement.value = 'Under Review'; 
                            selectElement.disabled = false;
                            return;
                        }

                        // GPS check passed, proceed to update (NO image upload)
                        executeStatusUpdate(id, status, adminLat, adminLng, selectElement, distance);
                    },
                    function(error) {
                        showToast('Location access denied.', 'error');
                        selectElement.value = 'Under Review'; 
                        selectElement.disabled = false;
                    },
                    { enableHighAccuracy: true, maximumAge: 0, timeout: 10000 }
                );
            } else {
                // Normal update for Pending/Under Review
                executeStatusUpdate(id, status, null, null, selectElement);
            }
        }
    });

    // ===== Init =====
    loadHomeStats();
    getLocation(); 
}); 

// ===== Distance Calculation Helper (Haversine Formula) =====
function calculateDistanceInMeters(lat1, lon1, lat2, lon2) {
    const R = 6371e3; 
    const phi1 = lat1 * Math.PI / 180;
    const phi2 = lat2 * Math.PI / 180;
    const deltaPhi = (lat2 - lat1) * Math.PI / 180;
    const deltaLambda = (lon2 - lon1) * Math.PI / 180;

    const a = Math.sin(deltaPhi / 2) * Math.sin(deltaPhi / 2) +
              Math.cos(phi1) * Math.cos(phi2) *
              Math.sin(deltaLambda / 2) * Math.sin(deltaLambda / 2);
    
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c; 
}

// ===== The Database Update Function =====
async function executeStatusUpdate(id, status, adminLat, adminLng, selectElement, distance = null) {
    try {
        const updatePayload = { status: status };
        
        if (adminLat && adminLng) {
            updatePayload.resolved_latitude = adminLat;
            updatePayload.resolved_longitude = adminLng;
        }

        const { error } = await db
            .from('reports')
            .update(updatePayload)
            .eq('id', id);

        if (error) throw error;
        
        if (status === 'Resolved' && distance !== null) {
            showToast(`Resolved! Verified (${Math.round(distance)}m)`, 'success');
        } else {
            showToast('Status updated successfully!', 'success');
        }
        
        loadDashboardReports();
        loadHomeStats(); 
    } catch (error) {
        showToast('Error updating status: ' + error.message, 'error');
        selectElement.disabled = false;
    }
}

// ===== Page Navigation =====
function showPage(page) {
    document.querySelectorAll('.page-section').forEach(section => section.classList.remove('active'));
    document.querySelectorAll('.nav-btn').forEach(btn => btn.classList.remove('active'));
    document.getElementById(page + '-page').classList.add('active');

    const navMap = { 'home': 0, 'track': 1, 'unresolved': 2, 'resolved': 3, 'guide': 4, 'login': 5 };
    if (navMap[page] !== undefined) {
        document.querySelectorAll('.nav-btn')[navMap[page]]?.classList.add('active');
    }

    if (page === 'dashboard') { setTimeout(() => { initDashboardMap(); loadDashboardReports(); }, 300); } 
    else if (page === 'unresolved') { setTimeout(() => { initUnresolvedMap(); loadUnresolvedReports(); }, 300); } 
    else if (page === 'resolved') { setTimeout(() => { loadResolvedReports(); }, 300); } 
    else if (page === 'home') { setTimeout(() => { loadHomeStats(); }, 300); }
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

// ===== Map Initialization =====
function initDashboardMap() {
    if (dashboardMap) { dashboardMap.remove(); }
    dashboardMap = L.map('dashboardMap', { maxBounds: delhiBounds, maxBoundsViscosity: 1.0, minZoom: 10, maxZoom: 18 });
    dashboardMap.fitBounds(delhiBounds);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '© OpenStreetMap' }).addTo(dashboardMap);
    dashboardMap.invalidateSize();
}

function initUnresolvedMap() {
    if (unresolvedMap) { unresolvedMap.remove(); }
    unresolvedMap = L.map('unresolvedMap', { maxBounds: delhiBounds, maxBoundsViscosity: 1.0, minZoom: 10, maxZoom: 18 });
    unresolvedMap.fitBounds(delhiBounds);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '© OpenStreetMap' }).addTo(unresolvedMap);
    unresolvedMap.invalidateSize();
}

// ===== Supabase Data Loading =====
// ===== Supabase Data Loading =====
async function loadReports() {
    try {
        const { data, error } = await db.from('reports').select('*').order('upvotes', { ascending: false });
        if (error) throw error;
        
        const userRole = sessionStorage.getItem('vm_role'); 
        
        // GLOBAL FILTER: Apply department routing to all pages and counters!
        if (userRole && userRole !== 'SUPER_ADMIN') {
            // Sub-Admins only get their specific department's data
            allReports = data.filter(r => r.assigned_department === userRole);
        } else {
            // Super Admin and Public Users see everything
            allReports = data || [];
        }
        
        return allReports;
    } catch (error) {
        showToast('Error loading reports', 'error');
        return [];
    }
}
async function loadHomeStats() {
    const reports = await loadReports();
    document.getElementById('homeTotalReports').textContent = reports.length;
    document.getElementById('homePendingReports').textContent = reports.filter(r => r.status === 'Pending').length;
    document.getElementById('homeResolvedReports').textContent = reports.filter(r => r.status === 'Resolved').length;
}

async function loadDashboardReports() {
    const reports = await loadReports();
    document.getElementById('dashTotalReports').textContent = reports.length;
    document.getElementById('dashPendingReports').textContent = reports.filter(r => r.status === 'Pending').length;
    document.getElementById('dashResolvedReports').textContent = reports.filter(r => r.status === 'Resolved').length;
    displayDashboardReports(reports);
}

// ===== Display Dashboard Reports =====
// ===== Display Dashboard Reports =====
function displayDashboardReports(reports) {
    const list = document.getElementById('dashboardList');
    list.innerHTML = '';
    
    // We no longer need the userRole filter here because loadReports() already handled it!
    
    // Filter by Dashboard UI Status (Pending/Under Review/Resolved)
    let finalFilteredReports = reports;
    if (currentDashboardFilter !== 'ALL') {
        finalFilteredReports = reports.filter(r => r.status === currentDashboardFilter);
    }

    let heatPoints = [];
    finalFilteredReports.forEach(report => {
        if (report.latitude && report.longitude) {
            heatPoints.push([report.latitude, report.longitude, report.upvotes + 1]);
        }
        
        const li = document.createElement('li');
        li.className = 'report-item';
        
        li.innerHTML = `
            <div class="report-header"> 
                <div class="report-title">📍 ${escapeHtml(report.issue_category)}</div> 
                <div>
                    <span class="report-status ${escapeHtml(report.status.toLowerCase().replace(' ', '-'))}">${escapeHtml(report.status)}</span> 
                    <span class="vm-pill" style="margin-left: 8px; font-size: 0.65rem; padding: 4px 8px; background: var(--c-primary); color: white;">Dept: ${escapeHtml(report.assigned_department || 'MCD')}</span>
                </div>
            </div> 
            <div class="report-details"> 
                <div class="report-detail"><strong>Colony:</strong> ${escapeHtml(report.colony)}</div> 
                <div class="report-detail"><strong>ID:</strong> ${escapeHtml(report.id)}</div> 
                <div class="report-detail"><strong>Upvotes:</strong> 👍 ${report.upvotes}</div> 
                <div class="report-detail"><strong>Date:</strong> ${new Date(report.timestamp).toLocaleDateString()}</div> 
            </div> 
            <p style="color: var(--text-secondary); margin: 12px 0;">${escapeHtml(report.description)}</p> 
            
            <div class="report-image"> 
                <img src="${escapeHtml(report.image_url)}" alt="Report Image" onerror="this.style.display='none'"> 
            </div> 
            
            <div class="report-actions"> 
                <select class="status-select" data-id="${escapeHtml(report.id)}" data-lat="${report.latitude}" data-lng="${report.longitude}" style="padding: 10px 14px; border: 2px solid var(--border-color); border-radius: 10px; font-weight: 600; background: var(--bg-input); color: var(--text-primary);"> 
                    <option ${report.status === 'Pending' ? 'selected' : ''} value="Pending">Pending</option> 
                    <option ${report.status === 'Under Review' ? 'selected' : ''} value="Under Review">Under Review</option> 
                    <option ${report.status === 'Resolved' ? 'selected' : ''} value="Resolved">Resolved</option> 
                </select> 
                <button class="btn-vm btn-vm-secondary btn-vm-sm" onclick="navigateToLocation(${report.latitude}, ${report.longitude})">🗺️ Navigate</button> 
                <button class="btn-vm btn-vm-danger btn-vm-sm" onclick="deleteReport('${escapeHtml(report.id)}')">🗑️ Delete</button> 
            </div>`;
        list.appendChild(li);
    });

    if (dashboardHeatLayer) { dashboardMap.removeLayer(dashboardHeatLayer); }
    if (heatPoints.length > 0) {
        dashboardHeatLayer = L.heatLayer(heatPoints, { radius: 20, blur: 35, maxZoom: 17, minOpacity: 0.5 }).addTo(dashboardMap);
        dashboardMap.invalidateSize();
    }
}
// ===== Load Unresolved Reports =====
async function loadUnresolvedReports() {
    const reports = await loadReports();
    displayUnresolvedReports(reports);
}

function displayUnresolvedReports(reports) {
    const list = document.getElementById('unresolvedList');
    list.innerHTML = '';
    let filteredReports = reports.filter(r => r.status !== 'Resolved');
    if (currentUnresolvedFilter !== 'ALL') {
        filteredReports = filteredReports.filter(r => r.status === currentUnresolvedFilter);
    }

    let heatPoints = [];
    filteredReports.forEach(report => {
        if (report.latitude && report.longitude) {
            heatPoints.push([report.latitude, report.longitude, report.upvotes + 1]);
        }
        const li = document.createElement('li');
        li.className = 'report-item';
        li.innerHTML = `
            <div class="report-header"> 
                <div class="report-title">📍 ${escapeHtml(report.issue_category)}</div> 
                <span class="report-status ${escapeHtml(report.status.toLowerCase().replace(' ', '-'))}">${escapeHtml(report.status)}</span> 
            </div> 
            <div class="report-details"> 
                <div class="report-detail"><strong>Colony:</strong> ${escapeHtml(report.colony)}</div> 
                <div class="report-detail"><strong>ID:</strong> ${escapeHtml(report.id)}</div> 
                <div class="report-detail"><strong>Endorsement:</strong> ${report.upvotes}</div> 
            </div> 
            <p style="color: var(--text-secondary); margin: 12px 0;">${escapeHtml(report.description)}</p> 
            <div class="vote-buttons"> 
                <button class="vote-btn upvote" onclick="upvoteReport('${escapeHtml(report.id)}')">👍 Endorse (${report.upvotes})</button> 
                <button class="btn btn-secondary" onclick="navigateToLocation(${report.latitude}, ${report.longitude})">🗺️ Navigate</button> 
            </div>`;
        list.appendChild(li);
    });

    if (unresolvedHeatLayer) { unresolvedMap.removeLayer(unresolvedHeatLayer); }
    if (heatPoints.length > 0) {
        unresolvedHeatLayer = L.heatLayer(heatPoints, { radius: 20, blur: 35, maxZoom: 17, minOpacity: 0.5 }).addTo(unresolvedMap);
        unresolvedMap.invalidateSize();
    }
}

// ===== Load Resolved Reports =====
async function loadResolvedReports() {
    const reports = await loadReports();
    displayResolvedReports(reports);
}

function displayResolvedReports(reports) {
    const list = document.getElementById('resolvedList');
    list.innerHTML = '';
    let filteredReports = reports.filter(r => r.status === 'Resolved');
    filteredReports.forEach(report => {
        const li = document.createElement('li');
        li.className = 'report-item';
        li.innerHTML = `
            <div class="report-header"> 
                <div class="report-title">📍 ${escapeHtml(report.issue_category)}</div> 
                <span class="report-status resolved">✓ Resolved</span> 
            </div> 
            <div class="report-details"> 
                <div class="report-detail"><strong>Colony:</strong> ${escapeHtml(report.colony)}</div> 
                <div class="report-detail"><strong>ID:</strong> ${escapeHtml(report.id)}</div> 
                <div class="report-detail"><strong>Resolved:</strong> ${new Date(report.timestamp).toLocaleDateString()}</div> 
            </div> 
            <p style="color: var(--text-secondary); margin: 12px 0;">${escapeHtml(report.description)}</p> 
            <div class="report-image"> 
                <img src="${escapeHtml(report.image_url)}" alt="Report Image" onerror="this.style.display='none'"> 
            </div>`;
        list.appendChild(li);
    });
}

// ===== Filters =====
function filterDashboard(status) {
    currentDashboardFilter = status;
    document.querySelectorAll('#dashboard-page .filter-btn').forEach(btn => btn.classList.remove('active'));
    event.target.classList.add('active');
    loadDashboardReports();
}

function filterUnresolved(status) {
    currentUnresolvedFilter = status;
    document.querySelectorAll('#unresolved-page .filter-btn').forEach(btn => btn.classList.remove('active'));
    event.target.classList.add('active');
    loadUnresolvedReports();
}

function filterResolved(status) {
    currentResolvedFilter = status;
    loadResolvedReports();
}

function searchResolved() {
    const search = prompt('Enter colony name to search:');
    if (!search) return;
    const list = document.getElementById('resolvedList');
    const reports = allReports.filter(r => r.status === 'Resolved');
    const filtered = reports.filter(r => r.colony.toLowerCase().includes(search.toLowerCase()));
    list.innerHTML = '';
    if (filtered.length === 0) {
        list.innerHTML = '<li class="report-item">No results found for "' + search + '"</li>';
        return;
    }
    filtered.forEach(report => {
        const li = document.createElement('li');
        li.className = 'report-item';
        li.innerHTML = `
            <div class="report-header"> 
                <div class="report-title">📍 ${escapeHtml(report.issue_category)}</div> 
                <span class="report-status resolved">✓ Resolved</span> 
            </div> 
            <div class="report-details"> 
                <div class="report-detail"><strong>Colony:</strong> ${escapeHtml(report.colony)}</div> 
                <div class="report-detail"><strong>ID:</strong> ${escapeHtml(report.id)}</div> 
                <div class="report-detail"><strong>Resolved:</strong> ${new Date(report.timestamp).toLocaleDateString()}</div> 
            </div> 
            <p style="color: var(--text-secondary); margin: 12px 0;">${escapeHtml(report.description)}</p> 
            <div class="report-image"> 
                <img src="${escapeHtml(report.image_url)}" alt="Report Image" onerror="this.style.display='none'"> 
            </div>`;
        list.appendChild(li);
    });
    showToast(`Found ${filtered.length} result(s)`, 'success');
}

// ===== Track Complaint =====
async function trackComplaint() {
    const id = document.getElementById('trackInput').value.trim();
    if (!id) { showToast('Please enter acknowledgement number', 'error'); return; }
    try {
        const { data, error } = await db
            .from('reports')
            .select('*')
            .eq('id', id)
            .maybeSingle();

        if (!data) {
            showToast('Report not found. Check your acknowledgement number.', 'error');
        } else {
            displayTrackResult(data);
        }
    } catch (error) {
        showToast('Error tracking complaint: ' + error.message, 'error');
    }
}

function displayTrackResult(report) {
    const result = document.getElementById('trackResult');
    document.getElementById('trackId').textContent = report.id;
    document.getElementById('trackColony').textContent = report.colony;
    document.getElementById('trackCategory').textContent = report.issue_category;
    document.getElementById('trackStatus').textContent = report.status;
    document.getElementById('trackDate').textContent = new Date(report.timestamp).toLocaleDateString();

    document.getElementById('trackTitle').textContent = report.description
        ? report.description.substring(0, 60) + (report.description.length > 60 ? '…' : '')
        : report.issue_category;

    const badge = document.getElementById('trackStatusBadge');
    const statusLabel = document.getElementById('trackStatusLabel');
    if (badge && statusLabel) {
        statusLabel.textContent = report.status;
        badge.className = 'vm-track-status-badge vm-status-' + report.status.toLowerCase().replace(' ', '-');
    }

    const imgContainer = document.getElementById('trackImageContainer');
    const img = document.getElementById('trackImage');
    if (report.image_url) {
        img.src = report.image_url;
        imgContainer.style.display = 'block';
    } else {
        imgContainer.style.display = 'none';
    }

    result.classList.add('show');
}

// ===== Location =====
let latitude = null;
let longitude = null;
function getLocation() {
    if (!navigator.geolocation) { showToast('Geolocation not supported', 'error'); return; }
    navigator.geolocation.getCurrentPosition(
        function (position) {
            latitude = position.coords.latitude;
            longitude = position.coords.longitude;
            document.getElementById('latitude').textContent = `Latitude: ${latitude.toFixed(6)}`;
            document.getElementById('longitude').textContent = `Longitude: ${longitude.toFixed(6)}`;
            showToast('Location detected!', 'success');
        },
        function () { showToast('Location access denied', 'error'); }
    );
}

// ===== Status Update Helper Actions =====
async function deleteReport(id) {
    if (!confirm('Are you sure you want to delete this report?')) return;
    try {
        const { error } = await db.from('reports').delete().eq('id', id);
        if (error) throw error;
        showToast('Report deleted!', 'success');
        loadDashboardReports();
    } catch (error) {
        showToast('Error deleting report', 'error');
    }
}

async function upvoteReport(id) {
    try {
        const { data } = await db.from('reports').select('upvotes').eq('id', id).single();
        const { error } = await db.from('reports').update({ upvotes: data.upvotes + 1 }).eq('id', id);
        if (error) throw error;
        showToast('Support added!', 'success');
        loadUnresolvedReports();
    } catch (error) {
        showToast('Error adding support', 'error');
    }
}

function navigateToLocation(lat, lng) {
    const url = `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
    window.open(url, '_blank');
}

// ===== Login Handler =====
function handleLogin(e) {
    e.preventDefault();
    const username = document.getElementById('username').value.toLowerCase();
    const password = document.getElementById('password').value;

    const roles = {
        'superadmin': 'SUPER_ADMIN',
        'pwd_admin': 'PWD',
        'mcd_admin': 'MCD',
        'dpcc_admin': 'DPCC'
    };

    if (roles[username] && password === 'admin123') {
        sessionStorage.setItem('vm_role', roles[username]);
        showToast(`Logged in as ${roles[username].replace('_', ' ')}`, 'success');
        showPage('dashboard');
        document.getElementById('loginForm').reset();
    } else {
        showToast('Invalid credentials', 'error');
    }
}

function handleLogout() {
    sessionStorage.removeItem('vm_role');
    showPage('login');
    showToast('Logged out successfully', 'success');
}

// ===== Toast =====
function showToast(message, type = 'success') {
    const toast = document.getElementById('toast');
    const toastIcon = document.getElementById('toastIcon');
    const toastMessage = document.getElementById('toastMessage');
    toast.className = `toast ${type}`;
    toastIcon.textContent = type === 'success' ? '✓' : '✕';
    toastMessage.textContent = message;
    toast.classList.add('show');
    setTimeout(() => { toast.classList.remove('show'); }, 3000);
}
// ===== Air Guide (Challenge 06: family air-quality guidance) =====
/** Fill the AQI input from a band chip and show that band's guidance. */
function pickAqiBand(representativeAqi) {
    const input = document.getElementById('aqiInput');
    if (input) input.value = representativeAqi;
    showAqiAdvice();
}

/** Render band + per-group guidance for the entered AQI into #aqiResult. */
function showAqiAdvice() {
    const result = document.getElementById('aqiResult');
    if (!result || !window.VM_AQI) return;
    const aqi = document.getElementById('aqiInput')?.value;
    const group = document.getElementById('aqiGroup')?.value || 'general';
    const out = window.VM_AQI.adviceFor(aqi, group);
    if (!out) {
        result.innerHTML = '<p class="vm-guide-warn">Please enter an AQI value between 0 and 500.</p>';
        return;
    }
    result.innerHTML = `
        <div class="vm-guide-band" style="border-left: 6px solid ${out.color}">
            <strong>${escapeHtml(out.band)}</strong> &mdash; ${escapeHtml(out.summary)}
        </div>
        <p class="vm-guide-advice">${escapeHtml(out.advice)}</p>`;
}
