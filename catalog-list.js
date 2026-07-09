// catalog-list.js
(function() {
	const appsContainer = document.getElementById('appsContainer');
	const projectsContainer = document.getElementById('projectsContainer');
	const runtimeConfigUrl = typeof window.SUNRISE_RUNTIME_CONFIG_URL === 'string'
		? window.SUNRISE_RUNTIME_CONFIG_URL.trim()
		: 'runtime-config.json';
	let backendBaseUrlPromise = null;

	const statusMessages = {
		ru: {
			loading: "Загрузка приложений...",
			projectsLoading: "Загрузка проектов...",
			noApps: "Приложения не найдены.",
			noProjects: "Проекты не найдены.",
			loadFailed: "Не удалось загрузить каталог приложений.",
			projectsLoadFailed: "Не удалось загрузить каталог проектов.",
			unnamed: "Без названия",
			noDescription: "Нет описания",
			open: "Открыть"
		},
		en: {
			loading: "Loading applications...",
			projectsLoading: "Loading projects...",
			noApps: "No applications found.",
			noProjects: "No projects found.",
			loadFailed: "Unable to load the applications catalog.",
			projectsLoadFailed: "Unable to load the projects catalog.",
			unnamed: "Unnamed",
			noDescription: "No description",
			open: "Open"
		}
	};

	async function resolveBackendBaseUrl() {
		const { protocol, hostname } = window.location;
		if (protocol === 'file:' || hostname === 'localhost' || hostname === '127.0.0.1') {
			return 'http://127.0.0.1:8082';
		}

		if (!backendBaseUrlPromise) {
			backendBaseUrlPromise = loadBackendBaseUrlFromRuntimeConfig();
		}

		return await backendBaseUrlPromise;
	}

	async function loadBackendBaseUrlFromRuntimeConfig() {
		try {
			const response = await fetch(runtimeConfigUrl, { cache: 'no-cache' });
			if (response.ok) {
				const payload = await response.json();
				const backendBaseUrl = typeof payload?.backendBaseUrl === 'string'
					? payload.backendBaseUrl.trim()
					: '';
				if (backendBaseUrl) {
					return backendBaseUrl.replace(/\/+$/, '');
				}
			}
		} catch (error) {
			console.warn('Error loading runtime config:', error);
		}

		return '';
	}

	async function fetchCatalogItems(kind, lang) {
		const backendBaseUrl = await resolveBackendBaseUrl();
		const response = await fetch(`${backendBaseUrl}/api/v1/${kind}?lang=${encodeURIComponent(lang)}`, {
			cache: 'no-cache'
		});
		if (!response.ok) {
			throw new Error(`HTTP ${response.status}`);
		}

		const payload = await response.json();
		return Array.isArray(payload?.items) ? payload.items : [];
	}

	async function fetchLatestDistribution(slug) {
		const backendBaseUrl = await resolveBackendBaseUrl();
		const response = await fetch(`${backendBaseUrl}/api/v1/distributions/latest?slug=${encodeURIComponent(slug)}`, {
			cache: 'no-cache'
		});
		if (response.status === 404) {
			return null;
		}
		if (!response.ok) {
			throw new Error(`HTTP ${response.status}`);
		}

		return await response.json();
	}

	function createPreview(item, messages) {
		if (item.previewUrl) {
			const img = document.createElement('img');
			img.src = item.previewUrl;
			img.alt = item.name || messages.unnamed;
			img.className = 'catalog-preview';
			img.onerror = () => {
				img.replaceWith(createPlaceholderPreview());
			};
			return img;
		}

		return createPlaceholderPreview();
	}

	function createAppBrandPanel(item, messages) {
		const panel = document.createElement('div');
		panel.className = 'app-brand-panel';

		const shell = document.createElement('div');
		shell.className = 'app-icon-shell';

		if (item.iconUrl) {
			const img = document.createElement('img');
			img.src = item.iconUrl;
			img.alt = item.name || messages.unnamed;
			img.className = 'app-icon';
			img.onerror = () => {
				img.replaceWith(createAppFallbackIcon());
			};
			shell.appendChild(img);
		} else {
			shell.appendChild(createAppFallbackIcon());
		}

		panel.appendChild(shell);
		return panel;
	}

	function createAppFallbackIcon() {
		const fallback = document.createElement('div');
		fallback.className = 'app-icon-fallback';
		fallback.textContent = '🌅';
		return fallback;
	}

	function createPlaceholderPreview() {
		const placeholder = document.createElement('div');
		placeholder.className = 'catalog-preview';
		placeholder.style.background = '#2a2f38';
		placeholder.style.display = 'flex';
		placeholder.style.alignItems = 'center';
		placeholder.style.justifyContent = 'center';
		placeholder.textContent = '🌅';
		return placeholder;
	}

	async function loadApps(lang) {
		const messages = statusMessages[lang] || statusMessages.en;

		if (!appsContainer) return;
		appsContainer.innerHTML = `<div class="loading">${messages.loading}</div>`;

		try {
			const apps = await fetchCatalogItems('apps', lang);
			if (apps.length === 0) {
				appsContainer.innerHTML = `<div class="loading">${messages.noApps}</div>`;
				return;
			}

			appsContainer.innerHTML = '';
			apps.forEach(app => {
				const card = document.createElement('div');
				card.className = 'catalog-card app-card';
				card.style.setProperty('--app-accent', app.themeAccentColor || '#f6b331');
				card.style.setProperty('--app-surface', app.themeSurfaceColor || '#181512');
				card.style.setProperty('--app-hero', app.themeHeroColor || '#362214');

				card.appendChild(createAppBrandPanel(app, messages));

				const nameEl = document.createElement('div');
				nameEl.className = 'catalog-name app-name';
				nameEl.textContent = app.name || messages.unnamed;
				card.appendChild(nameEl);

				const descEl = document.createElement('div');
				descEl.className = 'catalog-description app-description';
				descEl.textContent = app.description || messages.noDescription;
				card.appendChild(descEl);

				appsContainer.appendChild(card);
			});
		} catch (error) {
			console.warn('Error loading apps catalog:', error);
			appsContainer.innerHTML = `<div class="loading">${messages.loadFailed}</div>`;
		}
	}

	async function loadProjects(lang) {
		const messages = statusMessages[lang] || statusMessages.en;

		if (!projectsContainer) return;
		projectsContainer.innerHTML = `<div class="loading">${messages.projectsLoading}</div>`;

		try {
			const projects = await fetchCatalogItems('projects', lang);
			if (projects.length === 0) {
				projectsContainer.innerHTML = `<div class="loading">${messages.noProjects}</div>`;
				return;
			}

			projectsContainer.innerHTML = '';
			projects.forEach(project => {
				const card = document.createElement('div');
				card.className = 'catalog-card project-card';

				card.appendChild(createPreview(project, messages));

				const nameEl = document.createElement('div');
				nameEl.className = 'catalog-name project-name';
				nameEl.textContent = project.name || messages.unnamed;
				card.appendChild(nameEl);

				const descEl = document.createElement('div');
				descEl.className = 'catalog-description project-description';
				descEl.textContent = project.description || messages.noDescription;
				card.appendChild(descEl);

				if (Array.isArray(project.links) && project.links.length > 0) {
					const actionsEl = document.createElement('div');
					actionsEl.className = 'project-actions';
					project.links.forEach(link => {
						const linkEl = document.createElement('a');
						linkEl.className = 'project-link';
						linkEl.href = link.url;
						linkEl.target = link.target || '_blank';
						if (linkEl.target === '_blank') {
							linkEl.rel = 'noopener noreferrer';
						}
						linkEl.textContent = link.text || messages.open;
						actionsEl.appendChild(linkEl);
					});
					card.appendChild(actionsEl);
				}

				projectsContainer.appendChild(card);
			});
		} catch (error) {
			console.warn('Error loading projects catalog:', error);
			projectsContainer.innerHTML = `<div class="loading">${messages.projectsLoadFailed}</div>`;
		}
	}

	async function loadHubPackage() {
		try {
			return await fetchLatestDistribution('sunrise-hub');
		} catch (error) {
			console.warn('Error loading SunriseHub package:', error);
			return null;
		}
	}

	window.appLoader = { loadApps, loadProjects, loadHubPackage };
})();
