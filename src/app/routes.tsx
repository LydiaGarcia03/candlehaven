import { Navigate, type RouteObject } from 'react-router'
import { CampaignScreen } from '../features/campaign/CampaignScreen.tsx'
import { CharactersScreen } from '../features/character/CharactersScreen.tsx'
import { RulesScreen } from '../features/reference/RulesScreen.tsx'
import { CombatScreen } from '../features/scenario/CombatScreen.tsx'
import { NotFound, PageLayout, RootLayout, TabsLayout } from './layouts.tsx'

/** Screens opened less often load on demand; all of them are still in the precache for offline use. */
export const routes: RouteObject[] = [
  {
    element: <RootLayout />,
    children: [
      {
        element: <TabsLayout />,
        children: [
          // Later: with a fight open, the app opens straight into it.
          { index: true, element: <Navigate to="/campanha" replace /> },
          { path: 'campanha', element: <CampaignScreen /> },
          { path: 'personagens', element: <CharactersScreen /> },
          { path: 'combate', element: <CombatScreen /> },
          { path: 'regras', element: <RulesScreen /> },
        ],
      },
      {
        element: <PageLayout />,
        children: [
          {
            path: 'configuracoes',
            lazy: async () => ({ Component: (await import('../features/settings/SettingsScreen.tsx')).SettingsScreen }),
          },
          {
            path: 'sobre',
            lazy: async () => ({ Component: (await import('../features/settings/AboutScreen.tsx')).AboutScreen }),
          },
          {
            path: 'vitrine',
            lazy: async () => ({ Component: (await import('../features/settings/ShowcaseScreen.tsx')).ShowcaseScreen }),
          },
          { path: '*', element: <NotFound /> },
        ],
      },
    ],
  },
]
