import { Home, Layers, LayoutDashboard, PlusSquare, FolderOpen, ScanSearch, MapPin } from 'lucide-react'

export const routes = {
  home: '/', directory: '/reports', mine: '/reports/mine', report: '/reports/new',
  matches: '/matches', dashboard: '/dashboard', map: '/map', login: '/login',
  signup: '/signup', forgotPassword: '/forgot-password', profile: '/profile', settings: '/settings', chat: '/chat', admin: '/admin',
} as const

export const navigation = [
  { to: routes.home, label: 'Home', icon: Home },
  { to: routes.dashboard, label:'Dashboard', icon:LayoutDashboard },
  { to: routes.report, label:'Report item', icon:PlusSquare },
  { to: routes.mine, label:'My reports', icon:FolderOpen },
  { to: routes.matches, label:'Match engine', icon:ScanSearch },
  { to: routes.map, label:'Campus lost & found', icon:MapPin },
  { to: routes.directory, label: 'Explore reports', icon: Layers },
]

export const legacyRoutes = {
  'index.html': routes.home, 'all-reports.html': routes.directory,
  'my-reports.html': routes.mine, 'report.html': routes.report,
  'report-found.html': routes.report, 'matches.html': routes.matches,
  'dashboard.html': routes.dashboard, 'lost-found.html': routes.map,
  'login.html': routes.login, 'signup.html': routes.signup,
  'chat.html': routes.chat, 'admin.html': routes.admin,
} as const
