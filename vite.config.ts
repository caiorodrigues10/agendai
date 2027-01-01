import { BRAND_NAME } from './src/config/brand';
import path from 'path'
import fs from 'fs'
import { htmlRosa, paginasRosa } from './src/marketing/seoRosa'
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { parseFeatureFlag } from './src/config/features'

export default defineConfig(({ mode }) => {
	// Mesma flag da aplicação (`VITE_POSTS_ENABLED`): com o módulo de Posts
	// desligado, o chunk da página pública de post não entra no precache do
	// service worker (a rota nem existe neste build).
	const postsEnabled = parseFeatureFlag(loadEnv(mode, process.cwd(), 'VITE_').VITE_POSTS_ENABLED)
	return {
		// Scan the application entry; generated Storybook builds have their own dependencies.
		optimizeDeps: { entries: ['index.html'], include: ['react-dom/client'] },
		build: {
			rollupOptions: {
				output: {
					manualChunks(id) {
						if (id.replaceAll('\\', '/').includes('/node_modules/react-day-picker/')) return 'calendar-vendor';
						return undefined;
					},
				},
			},
		},
		server: {
			port: 3003,
			host: '0.0.0.0',
			proxy: {
				'/api': {
					target: 'http://127.0.0.1:3333',
					ws: true,
				},
			},
			allowedHosts: [
				'ngrok.com',
				'ngrok-free.app',
				'9429-2001-12b4-604-9700-3408-16b6-8813-bba4.ngrok-free.app',
				'2669-201-33-79-229.ngrok-free.app',
			],
		},
		// `vite preview` serve o build. Só o script de medição (e quem quiser)
		// liga o proxy de /api — sem isso o preview responde 404 em /api e o
		// e2e que roda sem backend não muda de comportamento.
		preview: process.env.MEASURE_API_PROXY
			? {
					port: Number(process.env.MEASURE_PORT || 4173),
					proxy: {
						'/api': {
							target: 'http://127.0.0.1:3333',
							ws: true,
						},
					},
				}
			: undefined,
		plugins: [
			react(),
			// Um index.html por página de beleza, com título, prévia e ícone rosa.
			{
				name: 'seo-paginas-rosa',
				apply: 'build' as const,
				writeBundle(options: { dir?: string }) {
					const dist = options.dir ?? path.resolve(__dirname, 'dist')
					const indice = path.join(dist, 'index.html')
					if (!fs.existsSync(indice)) return
					const base = fs.readFileSync(indice, 'utf8')
					const site = (loadEnv(mode, process.cwd(), 'VITE_').VITE_PUBLIC_SITE_URL || 'https://agendaja.dev.br').replace(/\/$/, '')
					for (const pagina of paginasRosa()) {
						const pasta = path.join(dist, pagina.path)
						fs.mkdirSync(pasta, { recursive: true })
						fs.writeFileSync(path.join(pasta, 'index.html'), htmlRosa(base, pagina, site))
					}
				},
			},
			// No Storybook (env STORYBOOK) o app não é servido como PWA.
			...(process.env.STORYBOOK ? [] : [VitePWA({
				registerType: 'prompt',
				injectRegister: null,
				// Arquivos do `public/` entram pela `globPatterns` do workbox abaixo
				// (manifest e demais assets são adicionados pelo próprio plugin).
				includeAssets: undefined,
				manifest: {
					id: '/',
					name: `${BRAND_NAME} — Gestão para salões, barbearias e studios`,
					short_name: BRAND_NAME,
					description:
						'Fila digital, agenda, clientes e gestão do salão em uma experiência mobile-first.',
					lang: 'pt-BR',
					start_url: '/app/overview?source=pwa',
					scope: '/',
					display: 'standalone',
					orientation: 'any',
					background_color: '#0f0f0f',
					theme_color: '#0f0f0f',
					categories: ['business', 'productivity', 'lifestyle'],
					icons: [
						{
							src: '/icons/pwa-192x192.png',
							sizes: '192x192',
							type: 'image/png',
							purpose: 'any',
						},
						{
							src: '/icons/pwa-512x512.png',
							sizes: '512x512',
							type: 'image/png',
							purpose: 'any',
						},
						{
							src: '/icons/pwa-maskable-192x192.png',
							sizes: '192x192',
							type: 'image/png',
							purpose: 'maskable',
						},
						{
							src: '/icons/pwa-maskable-512x512.png',
							sizes: '512x512',
							type: 'image/png',
							purpose: 'maskable',
						},
					],
					screenshots: [
						{
							src: '/screenshots/queue-real.webp',
							sizes: '1400x900',
							type: 'image/webp',
							form_factor: 'wide',
							label: 'Fila digital do salão',
						},
						{
							src: '/screenshots/appointments-real.webp',
							sizes: '1400x1001',
							type: 'image/webp',
							form_factor: 'wide',
							label: 'Agenda do salão',
						},
					],
					shortcuts: [
						{
							name: 'Fila',
							short_name: 'Fila',
							url: '/app/queue?source=pwa-shortcut',
							icons: [{ src: '/icons/pwa-192x192.png', sizes: '192x192' }],
						},
						{
							name: 'Agenda',
							short_name: 'Agenda',
							url: '/app/appointments?source=pwa-shortcut',
							icons: [{ src: '/icons/pwa-192x192.png', sizes: '192x192' }],
						},
					],
				},
				workbox: {
					importScripts: ['push-sw.js'],
					cleanupOutdatedCaches: true,
					clientsClaim: true,
					skipWaiting: false,
					navigateFallback: '/index.html',
					navigateFallbackDenylist: [/^\/api\//, /^\/robots\.txt$/, /^\/sitemap\.xml$/],
					// Shell + fechamento estático de TODAS as rotas públicas (/, /planos,
					// /login, /cadastro, /queue, marketing e conteúdos públicos) — o
					// pre-cache é o que garante que essas telas abram offline na
					// primeira visita. O restante (painel autenticado, etc.) entra no
					// cache de runtime após a primeira visita. Mantenha a lista em dia
					// com `npm run build && node scripts/precache-report.mjs --limit=3185427`
					// e com o e2e `e2e/pwa-offline.spec.ts`.
					globPatterns: [
						'push-sw.js',
						'index.html',
						'favicon.png',
						'brand/*.webp',
						'fonts/dm-sans-normal-latin.woff2',
						'fonts/dm-sans-italic-latin.woff2',
						'fonts/syne-normal-latin.woff2',
						'weather/*.jpg',
						'assets/index-*.{js,css}',
						'assets/ScrollTrigger-*.js',
						'assets/calendar-vendor-*.{js,css}',
						`assets/{LandingPage,MarketingLayout,PlansPage,LoginPage,PublicHome,ShopProfile,SmartSelect,Combination,${postsEnabled ? 'PostDetail,' : ''}schemas,passwordPolicy,utils,Toast,ModalShell,ConfirmDialog,StatusBadge,PasswordInput,clientPortalApi,documentUtils,notificationsApi,reputationApi,publicProductsApi,plansApi,recaptcha,reducedMotion,motion,softwareApplicationLd,subscriptionPaywall,trialCampaign,weatherVisuals,formatters,brand,Avatar,Button,Card,chart}-*.js`,
						// Páginas públicas carregadas por lazy(): sem elas no precache a
						// rota cai no ErrorBoundary offline (evidência do P1).
						'assets/{FeaturesPage,AiPredictivePage,SchedulingPage,AboutPage,ContactPage,PrivacyPolicyPage,TermsPage,ForgotPasswordPage,NotFoundPage,CommercialIntentPage,PricingPersuasionCharts,BarChart,CartesianChart,ThemeToggle}-*.js',
						// Páginas e blocos públicos que as rotas acima importam: sem eles
						// no precache o import dinâmico falha offline (evidência do P1).
						// Com o módulo de Posts desligado, `PublicPostPage` não é
						// importado pelo app — fica fora do precache.
						`assets/{${postsEnabled ? 'PublicPostPage,' : ''}PublicProductPage,PublicReviewPage,PublicNpsPage,PublicAppointmentManagePage,PublicOwnerInvitePage,ResetPasswordPage,QueueStatusCard,SegmentPicker,SeoHead,siteUrl,Tabs,Field,DynamicIcon,workbox-window.prod.es5}-*.js`,
					],
					runtimeCaching: [
						{
							urlPattern: ({ url }) => url.pathname.startsWith('/api/'),
							handler: 'NetworkOnly',
						},
						{
							// Chunks fora do precache (painel, gráficos do /planos etc.)
							// ficam disponíveis offline depois da primeira visita.
							urlPattern: ({ url }) => url.pathname.startsWith('/assets/'),
							handler: 'StaleWhileRevalidate',
							options: {
								cacheName: 'agendai-runtime-assets',
								cacheableResponse: { statuses: [0, 200] },
								expiration: { maxEntries: 160, maxAgeSeconds: 60 * 60 * 24 * 30 },
							},
						},
						{
							// Fontes fora do precache (latín-ext, grego) caem aqui.
							urlPattern: ({ url }) => url.pathname.startsWith('/fonts/'),
							handler: 'StaleWhileRevalidate',
							options: {
								cacheName: 'agendai-runtime-fonts',
								cacheableResponse: { statuses: [0, 200] },
								expiration: { maxEntries: 16, maxAgeSeconds: 60 * 60 * 24 * 365 },
							},
						},
						{
							urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
							handler: 'StaleWhileRevalidate',
							options: {
								cacheName: 'google-font-stylesheets',
								cacheableResponse: { statuses: [0, 200] },
							},
						},
						{
							urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
							handler: 'CacheFirst',
							options: {
								cacheName: 'google-font-files',
								cacheableResponse: { statuses: [0, 200] },
								expiration: { maxEntries: 12, maxAgeSeconds: 60 * 60 * 24 * 365 },
							},
						},
						{
							urlPattern: ({ url }) =>
								url.hostname !== 'storage.googleapis.com' &&
								!url.hostname.endsWith('.googleapis.com') &&
								/\.(?:png|jpg|jpeg|svg|webp|avif)$/i.test(url.pathname),
							handler: 'CacheFirst',
							options: {
								cacheName: 'agendai-static-images',
								cacheableResponse: { statuses: [0, 200] },
								expiration: { maxEntries: 80, maxAgeSeconds: 60 * 60 * 24 * 30 },
							},
						},
					],
				},
				devOptions: { enabled: false },
			})]),
		],
		resolve: {
			alias: {
				'@': path.resolve(__dirname, 'src'),
			},
		},
	}
})
