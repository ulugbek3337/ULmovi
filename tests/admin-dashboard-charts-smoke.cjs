const assert = require('node:assert/strict');
const fs = require('node:fs');

const html = fs.readFileSync('public/admin.html', 'utf8');
const js = fs.readFileSync('public/js/admin.js', 'utf8');
const css = fs.readFileSync('public/css/style.css', 'utf8');
const backend = fs.readFileSync('backend/index.php', 'utf8');
const driveJs = fs.readFileSync('public/js/google-drive.js', 'utf8');

const requiredIds = [
    'statMoviesCount',
    'statUsersCount',
    'statAdminsCount',
    'statSuperAdminsCount',
    'statSuspendedUsersCount',
    'statCommentsCount',
    'statLikesCount',
    'statDownloadsCount',
    'statViewsCount',
    'statRatingsCount',
    'statAverageRating',
    'activityPeriodLabel',
    'activityPeriodSelect',
    'activityMetricSelect',
    'activityExportBtn',
    'activityPeriodComparison',
    'activityTimeSeriesChart',
    'activityChartLegend',
    'rolesBreakdownChart',
    'accountStatusChart',
    'ratingDistributionChart',
    'reachTotalsChart',
    'topMoviesList',
    'recentUsersList',
    'googleDriveTab',
    'googleDriveStatus',
    'googleDriveMessage',
    'googleDriveConnectBtn',
    'movieDrivePickBtn',
    'movieDriveSelection',
    'movieDriveClearBtn',
];

for (const id of requiredIds) {
    assert.match(
        html,
        new RegExp(`\\bid=["']${id}["']`),
        `Missing admin element: ${id}`
    );
}

assert.match(html, /class="stat-cards"/,
    'GitHub statistics cards must remain present.');

assert.match(html, /class="admin-panel market-panel"/,
    'Extended analytics panel is missing.');

assert.match(js, /function renderTimeSeriesChart\(/,
    'Time-series chart renderer is missing.');

assert.match(js, /function renderActivityPeriodComparison\(/,
    'Period comparison renderer is missing.');

assert.match(js, /function renderCartesianBarChart\(/,
    'Cartesian chart renderer is missing.');

assert.match(js, /function exportActivityCsv\(/,
    'CSV export function is missing.');

assert.match(js, /fetchAPI\('admin_stats',\s*'GET',\s*\{\s*period_days:/,
    'Charts must request the selected statistics period.');

assert.match(js, /statCardMappings/,
    'Statistics cards are not connected to backend data.');

assert.match(js, /ULmoviGoogleDrive\?\.clearSelection\(\)/,
    'Google Drive selection must be cleared after successful use.');

const statsStart = backend.indexOf("case 'admin_stats':");
const statsEnd = backend.indexOf("case 'admin_upload_init':", statsStart);

assert.ok(statsStart >= 0 && statsEnd > statsStart,
    'Admin statistics API block is missing.');

const statsBlock = backend.slice(statsStart, statsEnd);

for (const key of [
    'role_breakdown',
    'status_breakdown',
    'rating_distribution',
    'daily_activity',
    'previous_totals',
    'current_period',
]) {
    assert.ok(statsBlock.includes(key),
        `Admin stats API does not provide ${key}.`);
}

assert.match(statsBlock, /role.*super_admin|super_admin[\s\S]*role/,
    'Extended analytics must be protected by the Super Admin role.');

assert.match(driveJs, /google_drive_status/,
    'Google Drive connection status handler is missing.');

assert.match(driveJs, /movieDrivePickBtn/,
    'Google Drive picker handler is missing.');

assert.match(css, /\.market-panel\s*\{/,
    'Analytics panel styles are missing.');

assert.match(css, /\.market-chart\s*\{/,
    'Analytics chart styles are missing.');

assert.match(css, /\.dashboard-chart-grid\s*\{/,
    'Dashboard chart grid is missing.');

assert.match(css, /\.ad-card\s*\{/,
    'Advertising card styles must be preserved.');

assert.match(css, /\.ad-hide-button\s*\{/,
    'Ad hide button styles must be preserved.');

console.log('ULmovi extended admin dashboard smoke tests passed.');
