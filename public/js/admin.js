document.addEventListener('DOMContentLoaded', async () => {
    const links = document.querySelectorAll('.tab-link[data-target]');
    const tabs = document.querySelectorAll('.tab-content');
    const modal = document.getElementById('movieModal');
    const movieForm = document.getElementById('movieForm');
    const videoInput = document.getElementById('movieVideo');
    const posterInput = document.getElementById('moviePoster');
    const progress = document.getElementById('uploadProgress');
    const uploadStatus = document.getElementById('uploadStatus');
    const pauseUploadButton = document.getElementById('pauseMovieUpload');
    const resumeUploadButton = document.getElementById('resumeMovieUpload');
    const cancelUploadButton = document.getElementById('cancelMovieUpload');
    const movieTable = document.getElementById('adminMoviesTableBody');
    const usersTable = document.getElementById('adminUsersTableBody');
    const rolesTable = document.getElementById('adminRolesTableBody');
    const adminsTable = document.getElementById('adminAdminsTableBody');
    const commentsTable = document.getElementById('adminCommentsTableBody');
    const status = document.getElementById('adminStatus');
    const movieSearch = document.getElementById('movieTableSearch');
    const movieCount = document.getElementById('movieTableCount');
    const userSearch = document.getElementById('userTableSearch');
    const userCount = document.getElementById('userTableCount');
    const topMoviesList = document.getElementById('topMoviesList');
    const recentUsersList = document.getElementById('recentUsersList');
    const refreshDashboardButton = document.getElementById('refreshDashboardBtn');

    const activityPeriodSelect = document.getElementById('activityPeriodSelect');
    const activityMetricSelect = document.getElementById('activityMetricSelect');
    const activityExportButton = document.getElementById('activityExportBtn');

    let selectedPeriodDays = 30;
    let selectedMetricKey = 'users';
    let latestStatsData = null;

    function renderTopMovies(movies) {
        const ranked = [...movies]
            .sort((a, b) => Number(b.views_count || 0) - Number(a.views_count || 0))
            .slice(0, 8);

        renderCartesianBarChart('topMoviesList', ranked.map((movie) => ({
            label: movie.title || 'Nomsiz kino',
            value: Number(movie.views_count || 0),
            color: '#38a9e8',
        })), 'Hozircha kino ma’lumoti mavjud emas.');
    }

    function renderRecentUsers(users) {
        const recent = [...users]
            .sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')))
            .slice(0, 5);
        if (!recent.length) {
            const empty = document.createElement('p');
            empty.className = 'insight-empty';
            empty.textContent = 'Hozircha foydalanuvchilar mavjud emas.';
            recentUsersList.replaceChildren(empty);
            return;
        }

        const items = recent.map((user) => {
            const item = document.createElement('div');
            item.className = 'recent-user-item';
            const avatar = document.createElement('span');
            avatar.className = 'recent-user-avatar';
            avatar.textContent = String(user.full_name || user.username || 'F').trim().slice(0, 1).toLocaleUpperCase('uz');
            const details = document.createElement('div');
            details.className = 'recent-user-details';
            const name = document.createElement('strong');
            name.textContent = user.full_name || user.username || 'Noma’lum foydalanuvchi';
            const email = document.createElement('span');
            email.textContent = user.email || '';
            details.append(name, email);
            const date = document.createElement('time');
            date.className = 'recent-user-date';
            date.textContent = user.created_at || 'Sana yo‘q';
            if (user.created_at) date.dateTime = user.created_at;
            item.append(avatar, details, date);
            return item;
        });
        recentUsersList.replaceChildren(...items);
    }

    function filterAdminTable(searchInput, tableBody, countElement, itemLabel) {
        const query = searchInput.value.trim().toLocaleLowerCase('uz');
        const rows = Array.from(tableBody.querySelectorAll('tr'))
            .filter((row) => !row.querySelector('.table-message'));
        let visibleCount = 0;

        rows.forEach((row) => {
            const matches = row.textContent.toLocaleLowerCase('uz').includes(query);
            row.hidden = !matches;
            if (matches) visibleCount += 1;
        });

        countElement.textContent = query
            ? `${visibleCount} / ${rows.length} ${itemLabel}`
            : `${rows.length} ${itemLabel}`;
    }

    const updateMovieTableView = () => filterAdminTable(movieSearch, movieTable, movieCount, 'ta kino');
    const updateUserTableView = () => filterAdminTable(userSearch, usersTable, userCount, 'ta foydalanuvchi');
    movieSearch.addEventListener('input', updateMovieTableView);
    userSearch.addEventListener('input', updateUserTableView);
    let currentUser = null;
    let editingMovieId = null;
    let editingAdId = null;
    let activeUpload = null;
    let activeTransfer = null;
    let uploadAbortController = null;
    let uploadPaused = false;
    let uploadBusy = false;
    let uploadFinalizing = false;
    const uploadStorageKey = 'ulmovi.pendingMovieUploads.v1';
    const maxVideoUploadBytes = 6 * 1024 * 1024 * 1024;

    function showMessage(message, isError = true) {
        status.textContent = message;
        status.classList.toggle('error', isError);
    }

    function cell(value) {
        const element = document.createElement('td');
        element.textContent = value ?? '';
        return element;
    }

    function genreName(value) {
        return ({
            action: 'Jangari',
            comedy: 'Komediya',
            drama: 'Drama',
            thriller: 'Triller',
            animation: 'Animatsiya',
            documentary: 'Hujjatli',
            romance: 'Romantik',
            adventure: 'Sarguzasht',
            other: 'Boshqa',
        })[value] || value || 'Ko‘rsatilmagan';
    }

    function activityName(value) {
        return ({
            user_registered: 'Hisob yaratildi',
            user_login: 'Tizimga kirdi',
            movie_download: 'Kino yuklab olindi',
            comment_added: 'Izoh qo‘shildi',
            movie_added: 'Kino qo‘shildi',
            movie_updated: 'Kino tahrirlandi',
            movie_deleted: 'Kino o‘chirildi',
            user_updated: 'Foydalanuvchi yangilandi',
            administrator_created: 'Administrator yaratildi',
            administrator_updated: 'Administrator ma’lumotlari yangilandi',
            user_role_or_status_changed: 'Foydalanuvchi roli yoki holati o‘zgartirildi',
            user_status_changed: 'Foydalanuvchi holati o‘zgartirildi',
            system_settings_updated: 'Tizim sozlamalari yangilandi',
            comment_moderated: 'Izoh moderatsiya qilindi',
            advertisement_saved: 'Reklama saqlandi',
            advertisement_deleted: 'Reklama o‘chirildi',
            profile_updated: 'Profil yangilandi',
            initial_super_admin_created: 'Super admin yaratildi',
        })[value] || 'Boshqa amal';
    }

    function roleName(value) {
        return ({
            user: 'Foydalanuvchi',
            admin: 'Admin',
            super_admin: 'Super Admin',
        })[value] || value;
    }

    function placementName(value) {
        return ({
            home: 'Bosh sahifa',
            between_sections: 'Bo‘limlar orasida',
            movie_detail: 'Kino tafsilotlari',
        })[value] || value;
    }

    function showEmpty(table, columns, message) {
        const row = document.createElement('tr');
        const column = cell(message);
        column.colSpan = columns;
        column.className = 'table-message';
        row.append(column);
        table.replaceChildren(row);
    }

    function svgNode(tag, attributes = {}, text = null) {
        const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
        Object.entries(attributes).forEach(([key, value]) => {
            node.setAttribute(key, String(value));
        });
        if (text !== null) node.textContent = String(text);
        return node;
    }

    function renderTimeSeriesChart(activity, metricKey) {
        const container = document.getElementById('activityTimeSeriesChart');
        const legend = document.getElementById('activityChartLegend');
        if (!container || !legend) return;

        const dates = Array.isArray(activity?.dates) ? activity.dates : [];
        const rawSeries = activity?.series || {};

        const definitions = {
            users: ['Yangi foydalanuvchilar', '#38a9e8'],
            movies: ['Yangi kinolar', '#f05262'],
            comments: ['Izohlar', '#f5b942'],
            likes: ['Yoqtirishlar', '#a78bfa'],
            downloads: ['Yuklab olishlar', '#35c99a'],
            ratings: ['Reytinglar', '#fb923c'],
            activity: ['Admin va tizim hodisalari', '#e879f9'],
        };

        const definition = definitions[metricKey];
        const values = Array.isArray(rawSeries[metricKey])
            ? rawSeries[metricKey].map((value) => Math.max(0, Number(value) || 0))
            : [];

        container.replaceChildren();
        legend.replaceChildren();

        if (!definition || !dates.length || values.length !== dates.length) {
            const empty = document.createElement('p');
            empty.className = 'insight-empty';
            empty.textContent = 'Bu ko‘rsatkich bo‘yicha tarixiy ma’lumot mavjud emas.';
            container.append(empty);
            return;
        }

        const [label, color] = definition;

        const width = 1100;
        const height = 390;
        const margin = { top: 25, right: 25, bottom: 65, left: 70 };
        const plotWidth = width - margin.left - margin.right;
        const plotHeight = height - margin.top - margin.bottom;

        const maximum = Math.max(1, ...values);
        const step = Math.max(1, Math.ceil(maximum / 5));
        const yMaximum = step * 5;

        const x = (index) => margin.left + (
            dates.length <= 1
                ? plotWidth / 2
                : (index / (dates.length - 1)) * plotWidth
        );

        const y = (value) => margin.top + plotHeight - (value / yMaximum) * plotHeight;

        const svg = svgNode('svg', {
            viewBox: `0 0 ${width} ${height}`,
            role: 'img',
            'aria-label': `${label}: X o‘qi sana, Y o‘qi son`,
            preserveAspectRatio: 'xMidYMid meet',
        });

        // Y o'qi va gorizontal grid
        for (let tick = 0; tick <= 5; tick += 1) {
            const value = tick * step;
            const py = y(value);

            svg.append(svgNode('line', {
                x1: margin.left,
                y1: py,
                x2: width - margin.right,
                y2: py,
                class: 'market-grid-line',
            }));

            svg.append(svgNode('text', {
                x: margin.left - 12,
                y: py + 4,
                'text-anchor': 'end',
                class: 'market-axis-text',
            }, value));
        }

        // X o'qi va vertikal grid
        const tickCount = Math.min(7, dates.length);
        const ticks = [...new Set(
            Array.from({ length: tickCount }, (_, index) =>
                Math.round(index * (dates.length - 1) / Math.max(1, tickCount - 1))
            )
        )];

        ticks.forEach((index) => {
            const px = x(index);

            svg.append(svgNode('line', {
                x1: px,
                y1: margin.top,
                x2: px,
                y2: margin.top + plotHeight,
                class: 'market-grid-line market-grid-vertical',
            }));

            svg.append(svgNode('text', {
                x: px,
                y: height - 35,
                'text-anchor': 'middle',
                class: 'market-axis-text',
            }, dates[index].slice(5).replace('-', '.')));
        });

        // O'qlar
        svg.append(svgNode('line', {
            x1: margin.left,
            y1: margin.top + plotHeight,
            x2: width - margin.right,
            y2: margin.top + plotHeight,
            class: 'market-axis-line',
        }));

        svg.append(svgNode('line', {
            x1: margin.left,
            y1: margin.top,
            x2: margin.left,
            y2: margin.top + plotHeight,
            class: 'market-axis-line',
        }));

        svg.append(svgNode('text', {
            x: margin.left + plotWidth / 2,
            y: height - 7,
            'text-anchor': 'middle',
            class: 'market-axis-title',
        }, 'X — Sana'));

        svg.append(svgNode('text', {
            transform: `translate(17 ${margin.top + plotHeight / 2}) rotate(-90)`,
            'text-anchor': 'middle',
            class: 'market-axis-title',
        }, 'Y — Soni'));

        // Grafik chizig'i va nuqtalar
        const pointString = values.map(
            (value, index) => `${x(index)},${y(value)}`
        ).join(' ');

        const areaPoints = [
            `${x(0)},${margin.top + plotHeight}`,
            ...values.map((value, index) => `${x(index)},${y(value)}`),
            `${x(values.length - 1)},${margin.top + plotHeight}`,
        ].join(' ');

        svg.append(svgNode('polygon', {
            points: areaPoints,
            fill: color,
            opacity: '.09',
        }));

        svg.append(svgNode('polyline', {
            points: pointString,
            fill: 'none',
            stroke: color,
            'stroke-width': 2.8,
            'stroke-linecap': 'round',
            'stroke-linejoin': 'round',
        }));

        values.forEach((value, index) => {
            const point = svgNode('circle', {
                cx: x(index),
                cy: y(value),
                r: 3.5,
                fill: color,
                stroke: '#111820',
                'stroke-width': 1.5,
                class: 'market-series-point',
            });

            point.append(svgNode('title', {}, `${dates[index]} · ${label}: ${value}`));
            svg.append(point);
        });

        container.append(svg);

        const legendItem = document.createElement('span');
        legendItem.className = 'market-legend-item';

        const dot = document.createElement('i');
        dot.style.backgroundColor = color;

        const legendText = document.createElement('span');
        legendText.textContent = label;

        legendItem.append(dot, legendText);
        legend.append(legendItem);
    }

    function renderActivityPeriodComparison(data, metricKey) {
        const element = document.getElementById('activityPeriodComparison');
        const label = document.getElementById('activityPeriodLabel');

        if (!element || !data || !data.daily_activity) return;

        const dates = data.daily_activity.dates || [];
        const values = data.daily_activity.series?.[metricKey] || [];
        const currentTotal = values.reduce(
            (sum, value) => sum + Math.max(0, Number(value) || 0), 0
        );

        const previousTotal = Math.max(
            0, Number(data.previous_totals?.[metricKey]) || 0
        );

        const difference = currentTotal - previousTotal;

        let changeText;
        let trend = 'neutral';

        if (previousTotal === 0 && currentTotal > 0) {
            changeText = 'Yangi faollik';
            trend = 'positive';
        } else if (previousTotal === 0) {
            changeText = '0%';
        } else {
            const percent = (difference / previousTotal) * 100;
            const sign = percent > 0 ? '+' : '';
            changeText = `${sign}${percent.toFixed(1)}%`;

            trend = difference > 0
                ? 'positive'
                : difference < 0
                    ? 'negative'
                    : 'neutral';
        }

        const metricLabel = activityMetricSelect.selectedOptions[0]?.textContent || metricKey;
        const currentPeriod = data.current_period || {};
        const previousPeriod = data.previous_period || {};

        element.className = `market-comparison ${trend}`;
        element.textContent =
            `${metricLabel}: joriy davr ${currentTotal.toLocaleString('uz-UZ')} ta ` +
            `(${currentPeriod.start || ''} — ${currentPeriod.end || ''}) · ` +
            `oldingi davr ${previousTotal.toLocaleString('uz-UZ')} ta ` +
            `(${previousPeriod.start || ''} — ${previousPeriod.end || ''}) · ` +
            `o‘zgarish ${changeText}`;

        if (label) {
            label.textContent =
                `${data.period_days || dates.length} kun · ${currentPeriod.start || ''} — ${currentPeriod.end || ''}`;
        }
    }

    function exportActivityCsv() {
        if (!latestStatsData?.daily_activity) {
            showMessage('Eksport qilish uchun statistika mavjud emas.');
            return;
        }

        const activity = latestStatsData.daily_activity;
        const dates = activity.dates || [];
        const values = activity.series?.[selectedMetricKey] || [];
        const metricLabel = activityMetricSelect.selectedOptions[0]?.textContent || selectedMetricKey;

        if (!dates.length || dates.length !== values.length) {
            showMessage('Tanlangan ko‘rsatkich uchun eksport ma’lumoti mavjud emas.');
            return;
        }

        const escapeCsv = (value) =>
            `"${String(value ?? '').replace(/"/g, '""')}"`;

        const rows = [
            ['Sana', 'Ko‘rsatkich', 'Qiymat'],
            ...dates.map((date, index) => [
                date,
                metricLabel,
                Math.max(0, Number(values[index]) || 0),
            ]),
        ];

        const csv = '\uFEFF' + rows.map(
            (row) => row.map(escapeCsv).join(',')
        ).join('\r\n');

        const blob = new Blob([csv], {
            type: 'text/csv;charset=utf-8;',
        });

        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');

        link.href = url;
        link.download =
            `ulmovi-${selectedMetricKey}-${selectedPeriodDays}-kun.csv`;

        document.body.append(link);
        link.click();
        link.remove();

        setTimeout(() => URL.revokeObjectURL(url), 1000);
    }

    function renderCartesianBarChart(containerId, items, emptyMessage) {
        const container = document.getElementById(containerId);
        if (!container) return;

        container.replaceChildren();

        const values = items.map((item) => ({
            label: String(item.label || ''),
            value: Math.max(0, Number(item.value) || 0),
            color: item.color || '#38a9e8',
        }));

        if (!values.length) {
            const empty = document.createElement('p');
            empty.className = 'insight-empty';
            empty.textContent = emptyMessage || 'Ma’lumot mavjud emas.';
            container.append(empty);
            return;
        }

        const width = 900;
        const height = 330;
        const margin = { top: 24, right: 22, bottom: 88, left: 64 };
        const plotWidth = width - margin.left - margin.right;
        const plotHeight = height - margin.top - margin.bottom;
        const maxValue = Math.max(1, ...values.map((item) => item.value));
        const step = Math.max(1, Math.ceil(maxValue / 5));
        const yMax = step * 5;
        const slot = plotWidth / values.length;
        const barWidth = Math.min(76, slot * 0.56);
        const y = (value) => margin.top + plotHeight - value / yMax * plotHeight;

        const svg = svgNode('svg', {
            viewBox: `0 0 ${width} ${height}`,
            role: 'img',
            'aria-label': 'Ustunli statistik grafik: gorizontal o‘q kategoriya, vertikal o‘q son',
            preserveAspectRatio: 'xMidYMid meet',
        });

        for (let tick = 0; tick <= 5; tick += 1) {
            const value = tick * step;
            const py = y(value);
            svg.append(svgNode('line', {
                x1: margin.left, y1: py,
                x2: width - margin.right, y2: py,
                class: 'market-grid-line',
            }));
            svg.append(svgNode('text', {
                x: margin.left - 10, y: py + 4,
                'text-anchor': 'end',
                class: 'market-axis-text',
            }, value));
        }

        svg.append(svgNode('line', {
            x1: margin.left, y1: margin.top + plotHeight,
            x2: width - margin.right, y2: margin.top + plotHeight,
            class: 'market-axis-line',
        }));
        svg.append(svgNode('line', {
            x1: margin.left, y1: margin.top,
            x2: margin.left, y2: margin.top + plotHeight,
            class: 'market-axis-line',
        }));

        values.forEach((item, index) => {
            const centerX = margin.left + slot * index + slot / 2;
            const barHeight = item.value / yMax * plotHeight;

            svg.append(svgNode('rect', {
                x: centerX - barWidth / 2,
                y: margin.top + plotHeight - barHeight,
                width: barWidth,
                height: barHeight,
                rx: 5,
                fill: item.color,
                class: 'market-bar',
            }));

            svg.append(svgNode('text', {
                x: centerX,
                y: Math.max(margin.top + 12, margin.top + plotHeight - barHeight - 9),
                'text-anchor': 'middle',
                class: 'market-value-text',
            }, item.value.toLocaleString('uz-UZ')));

            const label = item.label.length > 15
                ? `${item.label.slice(0, 13)}…`
                : item.label;

            const labelNode = svgNode('text', {
                x: centerX,
                y: margin.top + plotHeight + 23,
                'text-anchor': 'middle',
                class: 'market-axis-text',
            }, label);

            labelNode.append(svgNode('title', {}, item.label));
            svg.append(labelNode);
        });

        svg.append(svgNode('text', {
            x: margin.left + plotWidth / 2,
            y: height - 9,
            'text-anchor': 'middle',
            class: 'market-axis-title',
        }, 'X — Kategoriya'));

        svg.append(svgNode('text', {
            transform: `translate(17 ${margin.top + plotHeight / 2}) rotate(-90)`,
            'text-anchor': 'middle',
            class: 'market-axis-title',
        }, 'Y — Soni'));

        container.append(svg);
    }

    async function loadStats() {
        const result = await fetchAPI('admin_stats', 'GET', { period_days: selectedPeriodDays });
        if (!result.success) {
            throw new Error(result.error || 'Statistikani yuklab bo‘lmadi.');
        }

        const data = result.data || {};
        latestStatsData = data;

        const statCardMappings = {
            total_movies: 'statMoviesCount',
            total_users: 'statUsersCount',
            total_comments: 'statCommentsCount',
            total_likes: 'statLikesCount',
        };

        if (currentUser.role === 'super_admin') {
            Object.assign(statCardMappings, {
                total_admins: 'statAdminsCount',
                total_super_admins: 'statSuperAdminsCount',
                suspended_users: 'statSuspendedUsersCount',
                total_downloads: 'statDownloadsCount',
                total_views: 'statViewsCount',
                total_ratings: 'statRatingsCount',
                average_rating: 'statAverageRating',
            });
        }

        Object.entries(statCardMappings).forEach(([key, id]) => {
            const element = document.getElementById(id);
            if (!element) return;

            const value = Number(data[key] ?? 0);
            element.textContent = key === 'average_rating'
                ? value.toFixed(1)
                : value.toLocaleString('uz-UZ');
        });

        renderTimeSeriesChart(data.daily_activity, selectedMetricKey);
        renderActivityPeriodComparison(data, selectedMetricKey);

        if (currentUser.role === 'super_admin') {
            const roles = {
                user: 'Foydalanuvchi',
                admin: 'Admin',
                super_admin: 'Super Admin',
            };

            const statuses = {
                active: 'Faol',
                suspended: 'To‘xtatilgan',
            };

            renderCartesianBarChart(
                'rolesBreakdownChart',
                (data.role_breakdown || []).map((item) => ({
                    label: roles[item.role] || item.role,
                    value: item.total,
                })),
                'Hisoblar mavjud emas.'
            );

            renderCartesianBarChart(
                'accountStatusChart',
                (data.status_breakdown || []).map((item) => ({
                    label: statuses[item.status] || item.status,
                    value: item.total,
                })),
                'Holat ma’lumoti mavjud emas.'
            );

            const ratingMap = new Map(
                (data.rating_distribution || []).map((item) => [
                    Number(item.score), Number(item.total),
                ])
            );

            renderCartesianBarChart(
                'ratingDistributionChart',
                [1, 2, 3, 4, 5].map((score) => ({
                    label: `${score} ball`,
                    value: ratingMap.get(score) || 0,
                    color: '#e9b949',
                })),
                'Reytinglar mavjud emas.'
            );

            renderCartesianBarChart(
                'reachTotalsChart',
                [
                    { label: 'Umumiy ko‘rishlar', value: data.total_views, color: '#38a9e8' },
                    { label: 'Yuklab olishlar', value: data.total_downloads, color: '#35c99a' },
                ],
                'Umumiy ko‘rsatkichlar mavjud emas.'
            );
        }
    }

    async function loadMovies() {
        const result = await fetchAPI('get_movies');
        if (!result.success) throw new Error(result.error || 'Kinolarni yuklab bo‘lmadi.');
        if (!result.data.length) {
            showEmpty(movieTable, 6, 'Hozircha kino yo‘q.');
            updateMovieTableView();
            renderTopMovies([]);
            return;
        }
        const rows = result.data.map((movie) => {
            const row = document.createElement('tr');
            row.append(cell(movie.id), cell(movie.title), cell(genreName(movie.genre)), cell(movie.year), cell((movie.qualities || []).map((quality) => quality === 'original' ? 'Asl' : quality).join(', ') || 'Tashqi havola'));
            const actions = document.createElement('td');
            const edit = document.createElement('button');
            edit.className = 'table-action';
            edit.type = 'button';
            edit.textContent = 'Tahrirlash';
            edit.addEventListener('click', () => openMovieForm(movie));
            const remove = document.createElement('button');
            remove.className = 'table-action danger-action';
            remove.type = 'button';
            remove.textContent = 'O‘chirish';
            remove.addEventListener('click', async () => {
                if (!window.confirm(`“${movie.title}” kinoni va uning yuklangan fayllarini o‘chirasizmi?`)) return;
                try {
                    const deleted = await fetchAPI('admin_delete_movie', 'POST', { id: movie.id });
                    if (!deleted.success) throw new Error(deleted.error);
                    await refreshDashboard();
                } catch (error) {
                    showMessage(error.message || 'Kino o‘chirilmadi.');
                }
            });
            actions.append(edit, remove);
            row.append(actions);
            return row;
        });
        movieTable.replaceChildren(...rows);
        updateMovieTableView();
        renderTopMovies(result.data);
    }

    async function loadUsers() {
        const result = await fetchAPI('admin_get_users');
        if (!result.success) throw new Error(result.error || 'Foydalanuvchilarni yuklab bo‘lmadi.');
        const users = result.data.filter((user) => user.role === 'user');
        if (!users.length) {
            showEmpty(usersTable, 9, 'Foydalanuvchilar topilmadi.');
            updateUserTableView();
            renderRecentUsers([]);
            return;
        }
        const rows = users.map((user) => {
            const row = document.createElement('tr');
            row.append(
                cell(user.id),
                cell(user.username),
                cell(user.full_name),
                cell(user.email),
                cell(roleName(user.role)),
                cell(user.status === 'active' ? 'Faol' : 'To‘xtatilgan'),
                cell(user.created_at),
                cell(user.last_login_at || 'Kirmagan'),
            );
            const statusCell = document.createElement('td');
            const accountStatus = document.createElement('select');
            accountStatus.setAttribute('aria-label', `${user.name} holati`);
            [['active', 'Faol'], ['suspended', 'To‘xtatilgan']].forEach(([value, label]) => {
                const option = document.createElement('option');
                option.value = value;
                option.textContent = label;
                option.selected = user.status === value;
                accountStatus.append(option);
            });
            statusCell.append(accountStatus);
            const actions = document.createElement('td');
            const save = document.createElement('button');
            save.className = 'table-action';
            save.type = 'button';
            save.textContent = 'Saqlash';
            save.addEventListener('click', async () => {
                if (accountStatus.value === user.status) return;
                const actionName = accountStatus.value === 'suspended' ? 'to‘xtatish' : 'qayta faollashtirish';
                if (!window.confirm(`${user.name} hisobini ${actionName}ni tasdiqlaysizmi?`)) return;
                save.disabled = true;
                try {
                    const update = await fetchAPI('admin_update_user', 'POST', {
                        id: user.id,
                        role: 'user',
                        status: accountStatus.value,
                    });
                    if (!update.success) throw new Error(update.error);
                    await Promise.all([loadUsers(), loadStats()]);
                    showMessage('Foydalanuvchi holati yangilandi.', false);
                } catch (error) {
                    showMessage(error.message || 'Foydalanuvchi yangilanmadi.');
                    save.disabled = false;
                }
            });
            actions.append(save);
            row.append(statusCell, actions);
            return row;
        });
        usersTable.replaceChildren(...rows);
        updateUserTableView();
        renderRecentUsers(users);
    }

    async function loadRoleUsers() {
        const result = await fetchAPI('admin_get_users');
        if (!result.success) throw new Error(result.error || 'Rollar ro‘yxatini yuklab bo‘lmadi.');
        if (!result.data.length) {
            showEmpty(rolesTable, 9, 'Hisoblar topilmadi.');
            return;
        }
        const rows = result.data.map((user) => {
            const row = document.createElement('tr');
            row.append(cell(user.id), cell(user.username), cell(user.full_name), cell(user.email));
            const roleCell = document.createElement('td');
            const role = document.createElement('select');
            role.setAttribute('aria-label', `${user.name} roli`);
            [['user', 'Foydalanuvchi'], ['admin', 'Admin'], ['super_admin', 'Super Admin']].forEach(([value, label]) => {
                const option = document.createElement('option');
                option.value = value;
                option.textContent = label;
                option.selected = user.role === value;
                role.append(option);
            });
            const isSelf = Number(user.id) === Number(currentUser.id);
            role.disabled = isSelf;
            roleCell.append(role);

            const statusCell = document.createElement('td');
            const accountStatus = document.createElement('select');
            accountStatus.setAttribute('aria-label', `${user.name} holati`);
            [['active', 'Faol'], ['suspended', 'To‘xtatilgan']].forEach(([value, label]) => {
                const option = document.createElement('option');
                option.value = value;
                option.textContent = label;
                option.selected = user.status === value;
                accountStatus.append(option);
            });
            accountStatus.disabled = isSelf;
            statusCell.append(accountStatus);
            row.append(roleCell, statusCell, cell(user.created_at), cell(user.last_login_at || 'Kirmagan'));

            const actions = document.createElement('td');
            const save = document.createElement('button');
            save.className = 'table-action';
            save.type = 'button';
            save.textContent = 'Saqlash';
            save.disabled = isSelf;
            save.addEventListener('click', async () => {
                if (role.value === user.role && accountStatus.value === user.status) return;
                if (!window.confirm(`${user.name} uchun rol yoki hisob holatini o‘zgartirishni tasdiqlaysizmi?`)) return;
                save.disabled = true;
                try {
                    const update = await fetchAPI('admin_update_user', 'POST', {
                        id: user.id,
                        role: role.value,
                        status: accountStatus.value,
                    });
                    if (!update.success) throw new Error(update.error || 'Hisob yangilanmadi.');
                    await Promise.all([loadUsers(), loadRoleUsers(), loadAdmins(), loadStats()]);
                    showMessage('Foydalanuvchi roli va holati yangilandi.', false);
                } catch (error) {
                    showMessage(error.message || 'Foydalanuvchi yangilanmadi.');
                    save.disabled = false;
                }
            });
            actions.append(save);
            row.append(actions);
            return row;
        });
        rolesTable.replaceChildren(...rows);
    }

    async function loadAdmins() {
        const result = await fetchAPI('admin_get_admins');
        if (!result.success) throw new Error(result.error || 'Administratorlarni yuklab bo‘lmadi.');
        if (!result.data.length) {
            showEmpty(adminsTable, 10, 'Administrator hisoblari topilmadi.');
            return;
        }
        const rows = result.data.map((admin) => {
            const row = document.createElement('tr');
            row.append(cell(admin.id), cell(admin.username));
            const nameInput = document.createElement('input');
            nameInput.value = admin.full_name;
            nameInput.maxLength = 100;
            nameInput.setAttribute('aria-label', `${admin.full_name} to‘liq ismi`);
            const nameCell = document.createElement('td');
            nameCell.append(nameInput);
            const emailInput = document.createElement('input');
            emailInput.type = 'email';
            emailInput.value = admin.email;
            emailInput.maxLength = 254;
            emailInput.setAttribute('aria-label', `${admin.full_name} emaili`);
            const emailCell = document.createElement('td');
            emailCell.append(emailInput);
            row.append(nameCell, emailCell);

            const roleCell = document.createElement('td');
            const role = document.createElement('select');
            [['user', 'Foydalanuvchi'], ['admin', 'Admin'], ['super_admin', 'Super Admin']].forEach(([value, label]) => {
                const option = document.createElement('option');
                option.value = value;
                option.textContent = label;
                option.selected = admin.role === value;
                role.append(option);
            });
            const isSelf = Number(admin.id) === Number(currentUser.id);
            role.disabled = isSelf;
            roleCell.append(role);

            const statusCell = document.createElement('td');
            const accountStatus = document.createElement('select');
            [['active', 'Faol'], ['suspended', 'To‘xtatilgan']].forEach(([value, label]) => {
                const option = document.createElement('option');
                option.value = value;
                option.textContent = label;
                option.selected = admin.status === value;
                accountStatus.append(option);
            });
            accountStatus.disabled = isSelf;
            statusCell.append(accountStatus);
            row.append(roleCell, statusCell, cell(admin.created_at), cell(admin.last_login_at || 'Kirmagan'));

            const passwordCell = document.createElement('td');
            const passwordInput = document.createElement('input');
            passwordInput.type = 'password';
            passwordInput.minLength = 12;
            passwordInput.maxLength = 200;
            passwordInput.autocomplete = 'new-password';
            passwordInput.placeholder = 'Bo‘sh qoldirilsa o‘zgarmaydi';
            passwordInput.setAttribute('aria-label', `${admin.full_name} uchun yangi parol`);
            passwordCell.append(passwordInput);
            row.append(passwordCell);

            const actions = document.createElement('td');
            const save = document.createElement('button');
            save.className = 'table-action';
            save.type = 'button';
            save.textContent = 'Saqlash';
            save.addEventListener('click', async () => {
                const changed = nameInput.value !== admin.full_name
                    || emailInput.value !== admin.email
                    || role.value !== admin.role
                    || accountStatus.value !== admin.status
                    || passwordInput.value !== '';
                if (!changed) return;
                if (!window.confirm(`${admin.full_name} administrator hisobidagi o‘zgarishlarni tasdiqlaysizmi?`)) return;
                save.disabled = true;
                try {
                    const update = await fetchAPI('admin_update_admin', 'POST', {
                        id: admin.id,
                        name: nameInput.value,
                        email: emailInput.value,
                        role: role.value,
                        status: accountStatus.value,
                        new_password: passwordInput.value,
                    });
                    if (!update.success) throw new Error(update.error || 'Administrator yangilanmadi.');
                    await Promise.all([loadAdmins(), loadRoleUsers(), loadStats()]);
                    showMessage('Administrator hisobidagi o‘zgarishlar saqlandi.', false);
                } catch (error) {
                    showMessage(error.message || 'Administrator yangilanmadi.');
                    save.disabled = false;
                }
            });
            actions.append(save);
            row.append(actions);
            return row;
        });
        adminsTable.replaceChildren(...rows);
    }

    async function loadComments() {
        const result = await fetchAPI('admin_comments');
        if (!result.success) throw new Error(result.error || 'Izohlarni olib bo‘lmadi.');
        if (!result.data.length) {
            showEmpty(commentsTable, 5, 'Izohlar topilmadi.');
            return;
        }
        const rows = result.data.map((comment) => {
            const row = document.createElement('tr');
            row.append(cell(comment.movie_title), cell(comment.username), cell(comment.body), cell(Number(comment.is_hidden) ? 'Yashirilgan' : 'Ko‘rinadi'));
            const actions = document.createElement('td');
            const button = document.createElement('button');
            button.className = 'table-action';
            button.type = 'button';
            button.textContent = Number(comment.is_hidden) ? 'Ko‘rsatish' : 'Yashirish';
            button.addEventListener('click', async () => {
                try {
                    const result = await fetchAPI('admin_moderate_comment', 'POST', {
                        id: comment.id,
                        hidden: Number(comment.is_hidden) ? 0 : 1,
                    });
                    if (!result.success) throw new Error(result.error);
                    await Promise.all([loadComments(), loadStats()]);
                } catch (error) {
                    showMessage(error.message || 'Izoh holatini o‘zgartirib bo‘lmadi.');
                }
            });
            actions.append(button);
            row.append(actions);
            return row;
        });
        commentsTable.replaceChildren(...rows);
    }

    async function loadAds() {
        const result = await fetchAPI('admin_ads');
        if (!result.success) throw new Error(result.error || 'Reklamalarni olib bo‘lmadi.');
        const list = document.getElementById('adsList');
        list.replaceChildren();
        if (!result.data.length) {
            list.textContent = 'Hozircha reklama yo‘q.';
            return;
        }
        result.data.forEach((ad) => {
            const item = document.createElement('article');
            item.className = 'ad-item';
            const title = document.createElement('strong');
            title.textContent = ad.title;
            const placement = document.createElement('span');
            placement.textContent = ` · ${placementName(ad.placement)} · ${Number(ad.is_active) ? 'Faol' : 'Faol emas'}`;
            const actions = document.createElement('div');
            const edit = document.createElement('button');
            edit.type = 'button';
            edit.className = 'table-action';
            edit.textContent = 'Tahrirlash';
            edit.addEventListener('click', () => {
                editingAdId = Number(ad.id);
                document.getElementById('adTitle').value = ad.title;
                document.getElementById('adImage').value = ad.image_url || '';
                document.getElementById('adDestination').value = ad.destination_url;
                document.getElementById('adPlacement').value = ad.placement;
                document.getElementById('adFormMessage').textContent = 'Reklama tahrirlash uchun tanlandi.';
                document.querySelector('#adForm button[type="submit"]').textContent = 'O‘zgarishlarni saqlash';
                document.getElementById('adTitle').focus();
            });
            const toggle = document.createElement('button');
            toggle.type = 'button';
            toggle.className = 'table-action';
            toggle.textContent = Number(ad.is_active) ? 'O‘chirish' : 'Faollashtirish';
            toggle.addEventListener('click', async () => {
                try {
                    const saved = await fetchAPI('admin_save_ad', 'POST', {
                        id: ad.id,
                        title: ad.title,
                        image_url: ad.image_url,
                        destination_url: ad.destination_url,
                        placement: ad.placement,
                        is_active: Number(ad.is_active) ? 0 : 1,
                    });
                    if (!saved.success) throw new Error(saved.error);
                    await loadAds();
                } catch (error) {
                    showMessage(error.message || 'Reklama holatini o‘zgartirib bo‘lmadi.');
                }
            });
            const remove = document.createElement('button');
            remove.type = 'button';
            remove.className = 'table-action danger-action';
            remove.textContent = 'Butunlay o‘chirish';
            remove.addEventListener('click', async () => {
                if (!window.confirm('Reklamani butunlay o‘chirasizmi?')) return;
                try {
                    const deleted = await fetchAPI('admin_delete_ad', 'POST', { id: ad.id });
                    if (!deleted.success) throw new Error(deleted.error);
                    await loadAds();
                } catch (error) {
                    showMessage(error.message || 'Reklama o‘chirilmadi.');
                }
            });
            actions.append(edit, toggle, remove);
            item.append(title, placement, actions);
            list.append(item);
        });
    }

    async function loadSettings() {
        const result = await fetchAPI('admin_get_settings');
        if (!result.success) throw new Error(result.error || 'Tizim sozlamalarini yuklab bo‘lmadi.');
        const settings = result.data;
        document.getElementById('allowRegistration').value = settings.allow_registration || '1';
        document.getElementById('maintenanceMode').value = settings.maintenance_mode || '0';
        document.getElementById('ffmpegEnabled').value = settings.ffmpeg_enabled || '0';
        document.getElementById('ffmpegPath').value = settings.ffmpeg_path || '';
        document.getElementById('ffprobePath').value = settings.ffprobe_path || '';
        document.getElementById('loginAttemptLimit').value = settings.login_attempt_limit || '8';
        document.getElementById('loginWindowMinutes').value = settings.login_window_minutes || '15';
        let socialLinks = [];
        try {
            socialLinks = JSON.parse(settings.social_links || '[]');
            if (!Array.isArray(socialLinks)) socialLinks = [];
        } catch {
            socialLinks = [];
        }
        renderSocialLinks(socialLinks);
    }

    function renderSocialLinks(items = []) {
        const editor = document.getElementById('socialLinksEditor');
        if (!editor) return;
        editor.replaceChildren();
        items.slice(0, 12).forEach((item) => addSocialLinkRow(item));
        document.getElementById('socialLinksJson').value = JSON.stringify(collectSocialLinks());
    }

    function addSocialLinkRow(item = {}) {
        const editor = document.getElementById('socialLinksEditor');
        if (!editor || editor.children.length >= 12) {
            showMessage('Ko‘pi bilan 12 ta ijtimoiy havola qo‘shish mumkin.');
            return;
        }

        const row = document.createElement('div');
        row.className = 'social-link-row';

        const name = document.createElement('input');
        name.type = 'text';
        name.maxLength = 30;
        name.placeholder = 'Tarmoq nomi (masalan, Telegram)';
        name.setAttribute('aria-label', 'Ijtimoiy tarmoq nomi');
        name.value = typeof item.name === 'string' ? item.name : '';

        const url = document.createElement('input');
        url.type = 'url';
        url.maxLength = 500;
        url.placeholder = 'https://...';
        url.setAttribute('aria-label', 'Ijtimoiy tarmoq havolasi');
        url.value = typeof item.url === 'string' ? item.url : '';

        const remove = document.createElement('button');
        remove.type = 'button';
        remove.className = 'table-action danger-action';
        remove.textContent = 'O‘chirish';
        remove.addEventListener('click', () => {
            row.remove();
            document.getElementById('socialLinksJson').value = JSON.stringify(collectSocialLinks());
        });

        [name, url].forEach((input) => input.addEventListener('input', () => {
            document.getElementById('socialLinksJson').value = JSON.stringify(collectSocialLinks());
        }));

        row.append(name, url, remove);
        editor.append(row);
    }

    function collectSocialLinks() {
        return Array.from(document.querySelectorAll('#socialLinksEditor .social-link-row'))
            .map((row) => {
                const inputs = row.querySelectorAll('input');
                return { name: inputs[0].value.trim(), url: inputs[1].value.trim() };
            })
            .filter((item) => item.name || item.url);
    }

    async function loadActivityLogs() {
        const result = await fetchAPI('admin_activity_logs', 'GET', { limit: 100 });
        if (!result.success) throw new Error(result.error || 'Faollik jurnalini yuklab bo‘lmadi.');
        const table = document.getElementById('adminLogsTableBody');
        if (!result.data.length) {
            showEmpty(table, 5, 'Faollik qayd etilmagan.');
            return;
        }
        const rows = result.data.map((entry) => {
            const row = document.createElement('tr');
            row.append(
                cell(entry.created_at),
                cell(entry.actor_name || entry.actor_email || 'Tizim'),
                cell(entry.actor_role ? roleName(entry.actor_role) : 'Tizim'),
                cell(activityName(entry.event)),
                cell(entry.details),
            );
            return row;
        });
        table.replaceChildren(...rows);
    }

    async function refreshDashboard() {
        await Promise.all([loadStats(), loadMovies(), loadUsers()]);
    }

    function formatBytes(bytes) {
        if (bytes < 1024) return `${bytes} B`;
        const units = ['KB', 'MB', 'GB'];
        let value = bytes;
        let unit = -1;
        do {
            value /= 1024;
            unit += 1;
        } while (value >= 1024 && unit < units.length - 1);
        return `${value.toFixed(1)} ${units[unit]}`;
    }

    function pendingUploads() {
        try {
            const value = JSON.parse(localStorage.getItem(uploadStorageKey) || '[]');
            return Array.isArray(value) ? value : [];
        } catch {
            return [];
        }
    }

    function savePendingUpload(upload) {
        const uploads = pendingUploads().filter((item) => item.uploadId !== upload.uploadId);
        uploads.push({
            uploadId: upload.uploadId,
            fileName: upload.file.name,
            fileSize: upload.file.size,
            lastModified: upload.file.lastModified,
            metadata: upload.metadata,
        });
        localStorage.setItem(uploadStorageKey, JSON.stringify(uploads.slice(-20)));
    }

    function removePendingUpload(uploadId) {
        const uploads = pendingUploads().filter((item) => item.uploadId !== uploadId);
        localStorage.setItem(uploadStorageKey, JSON.stringify(uploads));
    }

    function pendingUploadFor(file, metadata) {
        return pendingUploads().find((item) => item.fileName === file.name
            && item.fileSize === file.size
            && item.lastModified === file.lastModified
            && JSON.stringify(item.metadata) === JSON.stringify(metadata));
    }

    function setUploadControls() {
        pauseUploadButton.hidden = !uploadBusy || uploadFinalizing;
        pauseUploadButton.disabled = uploadPaused || uploadFinalizing;
        resumeUploadButton.hidden = !activeUpload || uploadBusy || !uploadPaused;
        cancelUploadButton.hidden = !activeUpload;
        cancelUploadButton.disabled = uploadFinalizing;
    }

    async function createOrResumeUpload(file, metadata, poster) {
        const pending = pendingUploadFor(file, metadata);
        if (pending && /^[a-f0-9]{32}$/.test(pending.uploadId)) {
            const result = await fetchAPI('admin_upload_status', 'GET', { upload_id: pending.uploadId });
            if (result.success && result.data.status === 'completed') {
                removePendingUpload(pending.uploadId);
                return { completed: true };
            }
            if (result.success && result.data.status === 'uploading') {
                return {
                    uploadId: pending.uploadId,
                    file,
                    metadata,
                    poster,
                    chunkCount: result.data.chunk_count,
                    chunkSize: result.data.chunk_size,
                };
            }
            if (result.success && result.data.status === 'assembling') {
                throw new Error('Video serverda yakuniy yig‘ilmoqda. Bir necha daqiqadan so‘ng davom ettiring.');
            }
            if (result.http_status !== 404 && result.http_status !== 410) {
                throw new Error(result.error || 'Oldingi yuklash sessiyasini tekshirib bo‘lmadi.');
            }
            removePendingUpload(pending.uploadId);
        }

        const initData = new FormData();
        initData.append('title', metadata.title);
        initData.append('genre', metadata.genre);
        initData.append('year', metadata.year);
        initData.append('description', metadata.description);
        initData.append('total_size', String(file.size));
        const result = await fetchAPI('admin_upload_init', 'POST', initData);
        if (!result.success) throw new Error(result.error || 'Yuklash sessiyasini yaratib bo‘lmadi.');
        const upload = {
            uploadId: result.data.upload_id,
            file,
            metadata,
            poster,
            chunkCount: result.data.chunk_count,
            chunkSize: result.data.chunk_size,
        };
        savePendingUpload(upload);
        return upload;
    }

    function updateUploadProgress(completedBytes, currentBytes, totalBytes, baselineBytes, startedAt) {
        const sentBytes = Math.min(totalBytes, completedBytes + currentBytes);
        const percent = totalBytes ? Math.floor((sentBytes / totalBytes) * 100) : 0;
        progress.value = percent;
        const elapsed = (Date.now() - startedAt) / 1000;
        const speed = elapsed > 0 ? Math.max(0, sentBytes - baselineBytes) / elapsed : 0;
        const remainingSeconds = speed > 0 ? Math.ceil((totalBytes - sentBytes) / speed) : 0;
        const speedText = speed > 0 ? ` | ${formatBytes(speed)}/s | taxminan ${Math.ceil(remainingSeconds / 60)} daqiqa qoldi` : '';
        uploadStatus.textContent = `${percent}% | ${formatBytes(sentBytes)} / ${formatBytes(totalBytes)}${speedText}`;
    }

    async function transferUpload(upload) {
        if (uploadBusy) return { paused: true };
        uploadBusy = true;
        uploadPaused = false;
        uploadFinalizing = false;
        setUploadControls();
        try {
            const statusResult = await fetchAPI('admin_upload_status', 'GET', { upload_id: upload.uploadId });
            if (!statusResult.success) throw new Error(statusResult.error || 'Yuklash holatini tekshirib bo‘lmadi.');
            if (statusResult.data.status === 'completed') return { success: true, message: 'Kino muvaffaqiyatli yuklandi.' };
            if (statusResult.data.status !== 'uploading') throw new Error('Yuklash sessiyasi serverda boshqa amal bilan band.');

            const uploaded = new Set(statusResult.data.uploaded_chunks);
            let completedBytes = statusResult.data.uploaded_bytes;
            const baselineBytes = completedBytes;
            const startedAt = Date.now();
            progress.hidden = false;
            uploadStatus.textContent = `Davom etmoqda: ${formatBytes(completedBytes)} / ${formatBytes(upload.file.size)}`;
            for (let index = 0; index < upload.chunkCount; index += 1) {
                if (uploaded.has(index)) continue;
                if (uploadPaused) return { paused: true };

                const start = index * upload.chunkSize;
                const chunk = upload.file.slice(start, Math.min(start + upload.chunkSize, upload.file.size));
                const digest = await crypto.subtle.digest('SHA-256', await chunk.arrayBuffer());
                if (uploadPaused) return { paused: true };
                const chunkHash = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
                const chunkData = new FormData();
                chunkData.append('upload_id', upload.uploadId);
                chunkData.append('chunk_index', String(index));
                chunkData.append('chunk_sha256', chunkHash);
                chunkData.append('chunk', chunk, 'chunk.bin');
                uploadAbortController = new AbortController();
                const result = await fetchAPI('admin_upload_chunk', 'POST', chunkData, (percent) => {
                    updateUploadProgress(completedBytes, chunk.size * percent / 100, upload.file.size, baselineBytes, startedAt);
                }, uploadAbortController.signal);
                uploadAbortController = null;
                if (!result.success) throw new Error(result.error || `Video qismini (${index + 1}) yuklab bo‘lmadi.`);
                uploaded.add(index);
                completedBytes += chunk.size;
                updateUploadProgress(completedBytes, 0, upload.file.size, baselineBytes, startedAt);
            }

            uploadFinalizing = true;
            setUploadControls();
            uploadStatus.textContent = 'Barcha qismlar keldi. Video tekshirilmoqda va yig‘ilmoqda...';
            const finalizeData = new FormData();
            finalizeData.append('upload_id', upload.uploadId);
            if (upload.poster) finalizeData.append('poster', upload.poster);
            const result = await fetchAPI('admin_upload_finalize', 'POST', finalizeData);
            if (!result.success) throw new Error(result.error || 'Video yakunlanmadi. Qismlar saqlangan, qayta urinib ko‘rishingiz mumkin.');
            return { success: true, message: result.data.message };
        } catch (error) {
            if (uploadPaused && error.name === 'AbortError') {
                uploadStatus.textContent = 'Yuklash vaqtincha to‘xtatildi. Shu faylni qayta tanlab davom ettirishingiz mumkin.';
                return { paused: true };
            }
            throw error;
        } finally {
            uploadAbortController = null;
            uploadBusy = false;
            uploadFinalizing = false;
            setUploadControls();
        }
    }

    function finishUpload(result) {
        if (activeUpload) removePendingUpload(activeUpload.uploadId);
        activeUpload = null;
        uploadPaused = false;
        progress.value = 100;
        uploadStatus.textContent = 'Yuklash yakunlandi.';
        setUploadControls();
        return result;
    }

    function openMovieForm(movie = null) {
        editingMovieId = movie ? Number(movie.id) : null;
        movieForm.reset();
        window.ULmoviGoogleDrive?.clearSelection();
        document.getElementById('movieYear').value = String(movie?.year || new Date().getFullYear());
        document.getElementById('movieTitle').value = movie?.title || '';
        document.getElementById('movieGenre').value = movie?.genre || 'action';
        document.getElementById('movieDescription').value = movie?.description || '';
        document.getElementById('movieModalTitle').textContent = movie ? 'Kino ma’lumotlarini tahrirlash' : 'Kino qo‘shish';
        document.getElementById('saveMovieBtn').textContent = movie ? 'Saqlash' : 'Yuklash';
        document.getElementById('movieFormMessage').textContent = '';
        uploadStatus.textContent = '';
        progress.value = 0;
        progress.hidden = true;
        activeUpload = null;
        uploadPaused = false;
        setUploadControls();
        videoInput.required = !movie;
        videoInput.closest('.form-group').hidden = Boolean(movie);
        posterInput.closest('.form-group').hidden = Boolean(movie);
    if (window.ULmoviGoogleDrive) {
        window.ULmoviGoogleDrive.clearSelection();
    }
    const movieDriveGroup = document.getElementById('movieDriveGroup');
    if (movie && movieDriveGroup) movieDriveGroup.hidden = true;
        modal.classList.add('active');
    }

    function activateTab(targetId) {
        const target = document.getElementById(targetId);
        if (!target || target.hidden) return;
        links.forEach((item) => item.classList.toggle('active', item.dataset.target === targetId));
        tabs.forEach((tab) => tab.classList.toggle('active', tab.id === targetId));
    }

    links.forEach((link) => {
        link.addEventListener('click', (event) => {
            if (link.dataset.target) {
                event.preventDefault();
                activateTab(link.dataset.target);
            }
        });
    });
    activityPeriodSelect.addEventListener('change', async () => {
        const requestedDays = Number(activityPeriodSelect.value);

        if (![7, 30, 90, 365].includes(requestedDays)) {
            activityPeriodSelect.value = String(selectedPeriodDays);
            return;
        }

        selectedPeriodDays = requestedDays;
        activityPeriodSelect.disabled = true;

        try {
            await loadStats();
        } catch (error) {
            showMessage(error.message || 'Statistikani yangilab bo‘lmadi.');
        } finally {
            activityPeriodSelect.disabled = false;
        }
    });

    activityMetricSelect.addEventListener('change', () => {
        selectedMetricKey = activityMetricSelect.value;

        if (latestStatsData) {
            renderTimeSeriesChart(latestStatsData.daily_activity, selectedMetricKey);
            renderActivityPeriodComparison(latestStatsData, selectedMetricKey);
        }
    });

    activityExportButton.addEventListener('click', exportActivityCsv);

    refreshDashboardButton.addEventListener('click', async () => {
        refreshDashboardButton.disabled = true;
        refreshDashboardButton.textContent = 'Yangilanmoqda...';
        try {
            await refreshDashboard();
            showMessage('Boshqaruv ma’lumotlari yangilandi.', false);
        } catch (error) {
            showMessage(error.message || 'Boshqaruv ma’lumotlarini yangilab bo‘lmadi.');
        } finally {
            refreshDashboardButton.disabled = false;
            refreshDashboardButton.textContent = 'Yangilash';
        }
    });

    document.getElementById('openMovieModalBtn').addEventListener('click', () => openMovieForm());
    document.getElementById('closeModalBtn').addEventListener('click', () => modal.classList.remove('active'));
    modal.addEventListener('click', (event) => { if (event.target === modal) modal.classList.remove('active'); });
    pauseUploadButton.addEventListener('click', () => {
        uploadPaused = true;
        uploadAbortController?.abort();
    });
    resumeUploadButton.addEventListener('click', () => {
        if (!activeUpload || uploadBusy) return;
        uploadPaused = false;
        movieForm.requestSubmit();
    });
    cancelUploadButton.addEventListener('click', async () => {
        if (!activeUpload || uploadFinalizing) return;
        uploadPaused = true;
        uploadAbortController?.abort();
        if (activeTransfer) await activeTransfer.catch(() => {});
        try {
            const result = await fetchAPI('admin_upload_cancel', 'POST', { upload_id: activeUpload.uploadId });
            if (!result.success) throw new Error(result.error || 'Yuklashni bekor qilib bo‘lmadi.');
            removePendingUpload(activeUpload.uploadId);
            activeUpload = null;
            uploadPaused = false;
            progress.value = 0;
            uploadStatus.textContent = 'Yuklash bekor qilindi.';
            setUploadControls();
        } catch (error) {
            document.getElementById('movieFormMessage').textContent = error.message || 'Yuklashni bekor qilib bo‘lmadi.';
        }
    });

    movieForm.addEventListener('submit', async (event) => {
        event.preventDefault();
        const message = document.getElementById('movieFormMessage');
        const saveButton = document.getElementById('saveMovieBtn');
        const formData = new FormData(movieForm);
        formData.delete('poster');
        formData.delete('video');
        saveButton.disabled = true;
        message.textContent = '';
        if (!editingMovieId) {
            progress.hidden = false;
            progress.value = 0;
        }
        try {
            let result;
            if (editingMovieId) {
                formData.append('id', String(editingMovieId));
                result = await fetchAPI('admin_update_movie', 'POST', formData);
            } else if (window.ULmoviGoogleDrive?.selectedFile) {
                const driveFile = window.ULmoviGoogleDrive.selectedFile;
                formData.append('drive_file_id', driveFile.id);

                const poster = posterInput.files[0];
                if (poster) formData.append('poster', poster);

                progress.hidden = true;
                uploadStatus.textContent = 'Google Drive videosi tekshirilmoqda...';
                result = await fetchAPI('admin_add_drive_movie', 'POST', formData);
            } else {
                const video = videoInput.files[0];
                if (!video) throw new Error('MP4 yoki WebM video faylini tanlang.');
                if (video.size > maxVideoUploadBytes) throw new Error('Video 6 GB chegarasidan katta. Kichikroq fayl tanlang.');
                if (!crypto?.subtle) throw new Error('Brauzer xavfsiz ulanishni qo‘llamaydi. Lokalhost yoki HTTPS manzilidan foydalaning.');
                const metadata = {
                    title: document.getElementById('movieTitle').value.trim(),
                    genre: document.getElementById('movieGenre').value,
                    year: document.getElementById('movieYear').value,
                    description: document.getElementById('movieDescription').value.trim(),
                };
                const poster = posterInput.files[0] || null;
                const upload = await createOrResumeUpload(video, metadata, poster);
                if (upload.completed) {
                    result = { success: true, message: 'Bu video avval muvaffaqiyatli yuklangan.' };
                } else {
                    activeUpload = upload;
                    uploadPaused = false;
                    activeTransfer = transferUpload(upload);
                    result = await activeTransfer;
                    if (result.paused) return;
                    finishUpload(result);
                }
            }
            if (!result.success) throw new Error(result.error || 'Kino saqlanmadi.');
            modal.classList.remove('active');
            window.ULmoviGoogleDrive?.clearSelection();
            progress.value = 0;
            progress.hidden = true;
            await refreshDashboard();
            showMessage(result.message, false);
        } catch (error) {
            message.textContent = error.message || 'Kino saqlanmadi.';
        } finally {
            saveButton.disabled = false;
            if (!activeUpload) progress.hidden = true;
            setUploadControls();
        }
    });

    document.getElementById('adForm').addEventListener('submit', async (event) => {
        event.preventDefault();
        const form = event.currentTarget;
        const resultMessage = document.getElementById('adFormMessage');
        const data = new FormData(form);
        data.set('is_active', '1');
        if (editingAdId) data.set('id', String(editingAdId));
        try {
            const result = await fetchAPI('admin_save_ad', 'POST', data);
            if (!result.success) throw new Error(result.error || 'Reklama saqlanmadi.');
            form.reset();
            editingAdId = null;
            form.querySelector('button[type="submit"]').textContent = 'Reklama qo‘shish';
            await loadAds();
            resultMessage.textContent = 'Reklama saqlandi.';
        } catch (error) {
            resultMessage.textContent = error.message || 'Reklama saqlanmadi.';
        }
    });

    const adminCreateForm = document.getElementById('adminCreateForm');
    adminCreateForm.addEventListener('submit', async (event) => {
        event.preventDefault();
        const message = document.getElementById('adminCreateMessage');
        if (!window.confirm('Yangi Admin hisobini yaratishni tasdiqlaysizmi?')) return;
        const values = Object.fromEntries(new FormData(adminCreateForm));
        try {
            const result = await fetchAPI('admin_create_admin', 'POST', values);
            if (!result.success) throw new Error(result.error || 'Administrator yaratilmadi.');
            adminCreateForm.reset();
            await Promise.all([loadAdmins(), loadRoleUsers(), loadStats()]);
            message.textContent = 'Admin hisobi yaratildi.';
        } catch (error) {
            message.textContent = error.message || 'Admin hisobi yaratilmadi.';
        }
    });

    document.getElementById('addSocialLinkBtn').addEventListener('click', () => {
        addSocialLinkRow();
        document.getElementById('socialLinksJson').value = JSON.stringify(collectSocialLinks());
    });

    document.getElementById('settingsForm').addEventListener('submit', async (event) => {
        event.preventDefault();
        document.getElementById('socialLinksJson').value = JSON.stringify(collectSocialLinks());
        const message = document.getElementById('settingsMessage');
        if (!window.confirm('Global sozlamalarni yangilashni tasdiqlaysizmi? Ayrim o‘zgarishlar foydalanuvchilarga darhol ta’sir qiladi.')) return;
        const values = Object.fromEntries(new FormData(event.currentTarget));
        try {
            const result = await fetchAPI('admin_save_settings', 'POST', values);
            if (!result.success) throw new Error(result.error || 'Sozlamalar saqlanmadi.');
            message.textContent = 'Tizim sozlamalari saqlandi.';
            showMessage('Tizim sozlamalari yangilandi.', false);
        } catch (error) {
            message.textContent = error.message || 'Sozlamalar saqlanmadi.';
            message.classList.add('error');
        }
    });

    try {
        currentUser = await requireAdmin();
        if (!currentUser) return;
        const isSuperAdmin = currentUser.role === 'super_admin';

        if (isSuperAdmin) {
            const extraMetrics = [
                ['downloads', 'Yuklab olishlar'],
                ['ratings', 'Reytinglar'],
                ['activity', 'Admin va tizim hodisalari'],
            ];

            extraMetrics.forEach(([value, label]) => {
                const option = document.createElement('option');
                option.value = value;
                option.textContent = label;
                activityMetricSelect.append(option);
            });
        }

        selectedPeriodDays = Number(activityPeriodSelect.value) || 30;
        selectedMetricKey = activityMetricSelect.value || 'users';

        document.querySelectorAll('.super-admin-only').forEach((element) => {
            element.hidden = !isSuperAdmin;
        });
        document.getElementById('adminRoleDisplay').textContent = isSuperAdmin ? 'Super Admin' : 'Admin';
        document.querySelector('.admin-header h1').textContent = isSuperAdmin ? 'Super Admin paneli' : 'Admin paneli';
        const requestedTab = window.location.hash.slice(1);
        if (requestedTab) activateTab(requestedTab);
        await Promise.all([loadStats(), loadMovies(), loadUsers(), loadComments(), loadAds()]);
        if (isSuperAdmin) {
            await Promise.all([loadRoleUsers(), loadAdmins(), loadSettings(), loadActivityLogs()]);
        }
    } catch (error) {
        showMessage(error.message || 'Admin panel yuklanmadi.');
        showEmpty(movieTable, 6, error.message || 'Ma’lumot yuklanmadi.');
        showEmpty(usersTable, 9, error.message || 'Ma’lumot yuklanmadi.');
        showEmpty(commentsTable, 5, error.message);
    }
});
