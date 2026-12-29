import type { RouteObject } from 'react-router'
import { CampaignList } from '../features/campaign/CampaignList.tsx'
import { CharactersScreen } from '../features/character/CharactersScreen.tsx'
import { RulesScreen } from '../features/reference/RulesScreen.tsx'
import { NotFound, PageLayout, RootLayout, TabsLayout } from './layouts.tsx'
import { StartRedirect } from './StartRedirect.tsx'

/** Screens opened less often load on demand; all of them are still in the precache for offline use. */
export const routes: RouteObject[] = [
  {
    element: <RootLayout />,
    children: [
      {
        element: <TabsLayout />,
        children: [
          { index: true, element: <StartRedirect /> },
          { path: 'campanha', element: <CampaignList /> },
          {
            path: 'campanha/:campaignId',
            lazy: async () => ({ Component: (await import('../features/campaign/CampaignHome.tsx')).CampaignHome }),
          },
          {
            path: 'campanha/:campaignId/cenarios',
            lazy: async () => ({ Component: (await import('../features/campaign/ScenarioList.tsx')).ScenarioList }),
          },
          { path: 'personagens', element: <CharactersScreen /> },
          {
            path: 'combate',
            lazy: async () => ({ Component: (await import('../features/scenario/CombatScreen.tsx')).CombatScreen }),
          },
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
            path: 'combate/bau/:id',
            lazy: async () => ({ Component: (await import('../features/scenario/ChestScreen.tsx')).ChestScreen }),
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
