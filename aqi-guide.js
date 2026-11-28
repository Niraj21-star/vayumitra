/**
 * aqi-guide.js — Indian National AQI (NAQI) band data and family health guidance.
 *
 * Pure data + pure functions, shared by:
 *   - the browser (window.VM_AQI, used by the Air Guide page in index.html), and
 *   - the Node test suite (tests/aqi-guide.test.js) via CommonJS export.
 *
 * Band ranges follow the CPCB National AQI for India. The advice text is
 * general public-health guidance for families during polluted / smoggy days;
 * it is not medical advice for any individual.
 */
(function (global) {
    'use strict';

    var AQI_BANDS = [
        {
            min: 0, max: 50, name: 'Good', color: '#00b050',
            summary: 'Air quality is satisfactory and poses little or no risk.',
            advice: {
                general: 'Enjoy outdoor activities as usual. Keep windows open for fresh air when traffic is low.',
                children: 'Children can play outdoors freely. A great day for outdoor sports and cycling.',
                elderly: 'No restrictions. Morning walks are fine at any hour.',
                asthma: 'No extra precautions needed. Keep the reliever inhaler handy as always.',
                pregnancy: 'No restrictions. Outdoor walks are fine.'
            }
        },
        {
            min: 51, max: 100, name: 'Satisfactory', color: '#92d050',
            summary: 'Air quality is acceptable. Unusually sensitive people should watch for symptoms.',
            advice: {
                general: 'Outdoor activity is fine for most people. Sensitive people should shorten very intense exercise.',
                children: 'Outdoor play is fine. Watch children with allergies for coughing or eye irritation.',
                elderly: 'Walks are fine. Those with chronic lung disease should carry their medication.',
                asthma: 'Mild caution: reduce prolonged heavy exertion outdoors if symptoms appear.',
                pregnancy: 'Normal activity is fine. Prefer parks over roadsides for walks.'
            }
        },
        {
            min: 101, max: 200, name: 'Moderate', color: '#ffff00',
            summary: 'Sensitive groups may experience health effects. The general public is less likely to be affected.',
            advice: {
                general: 'Prefer early morning or late evening for exercise. Consider an N95 mask near heavy traffic or construction dust.',
                children: 'Limit long, intense outdoor play, especially near roads. Prefer indoor games on visibly hazy days.',
                elderly: 'Shorten morning walks and avoid main roads. Walk inside a park or indoors instead.',
                asthma: 'Reduce outdoor exertion, keep the reliever inhaler with you, and follow your action plan if symptoms rise.',
                pregnancy: 'Keep walks short and away from traffic. Ventilate the home when outdoor air looks clearer, usually midday.'
            }
        },
        {
            min: 201, max: 300, name: 'Poor', color: '#ff7e00',
            summary: 'Everyone may begin to experience health effects; sensitive groups may experience more serious effects.',
            advice: {
                general: 'Avoid long outdoor exertion. Wear a well-fitted N95/KN95 mask outdoors. Keep windows closed during peak traffic hours.',
                children: 'Keep children indoors as much as possible. No outdoor sports. Watch for cough, wheeze or unusual tiredness.',
                elderly: 'Stay indoors, especially early morning when smog is densest. Postpone walks or move them indoors.',
                asthma: 'Stay indoors, keep medication and nebuliser ready, and seek medical help early if symptoms worsen.',
                pregnancy: 'Stay indoors as much as possible, use a mask if you must go out, and keep indoor air clean (purifier if available).'
            }
        },
        {
            min: 301, max: 400, name: 'Very Poor', color: '#ff0000',
            summary: 'Health alert: the risk of health effects is increased for everyone, including respiratory illness on prolonged exposure.',
            advice: {
                general: 'Avoid all outdoor exertion. Wear an N95 mask for any essential trip outside. Run an air purifier indoors if you have one; seal gaps under doors.',
                children: 'Strictly indoors. Schools and parents should cancel outdoor activities. Seek care for persistent cough or breathing difficulty.',
                elderly: 'Strictly indoors. Those with heart or lung disease should keep medicines ready and avoid any exertion.',
                asthma: 'Strictly indoors. Follow your asthma action plan and contact your doctor at the first sign of an attack.',
                pregnancy: 'Strictly indoors with clean air. Avoid smoke of every kind, including incense and mosquito coils.'
            }
        },
        {
            min: 401, max: 500, name: 'Severe', color: '#99004d',
            summary: 'Health warning of emergency conditions: the entire population is more likely to be affected, including serious effects on healthy people.',
            advice: {
                general: 'Stay indoors. Treat outdoor air like a hazard: N95 mask even for short exits, purifier on, windows and doors sealed. Postpone all non-essential travel.',
                children: 'No outdoor time at all. Watch closely for breathing difficulty, bluish lips or extreme drowsiness and seek emergency care if seen.',
                elderly: 'No outdoor time. Keep emergency contacts and medicines within reach; arrange a check-in with family.',
                asthma: 'Highest alert. Stay in the cleanest room, keep rescue medication ready, and seek emergency help for any attack that does not ease.',
                pregnancy: 'Stay indoors in filtered air and contact your doctor if you feel breathless, dizzy or unwell.'
            }
        }
    ];

    var GROUPS = ['general', 'children', 'elderly', 'asthma', 'pregnancy'];

    /**
     * Return the NAQI band for an AQI value.
     * Values above 500 clamp to Severe; negative or non-numeric input returns null.
     */
    function getBandForAqi(aqi) {
        if (typeof aqi === 'string' && aqi.trim() === '') return null;
        var value = Number(aqi);
        if (!isFinite(value) || value < 0) return null;
        if (value > 500) value = 500;
        for (var i = 0; i < AQI_BANDS.length; i++) {
            if (value >= AQI_BANDS[i].min && value <= AQI_BANDS[i].max) return AQI_BANDS[i];
        }
        return null;
    }

    /**
     * Return guidance text for an AQI value and a family group
     * ('general' | 'children' | 'elderly' | 'asthma' | 'pregnancy').
     * Unknown groups fall back to 'general'. Invalid AQI returns null.
     */
    function adviceFor(aqi, group) {
        var band = getBandForAqi(aqi);
        if (!band) return null;
        var key = GROUPS.indexOf(group) >= 0 ? group : 'general';
        return { band: band.name, color: band.color, summary: band.summary, advice: band.advice[key] };
    }

    var api = { AQI_BANDS: AQI_BANDS, GROUPS: GROUPS, getBandForAqi: getBandForAqi, adviceFor: adviceFor };

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = api;
    }
    global.VM_AQI = api;
})(typeof window !== 'undefined' ? window : globalThis);
