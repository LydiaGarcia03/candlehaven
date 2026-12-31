import type { RouteObject } from 'react-router'
import { CampaignList } from '../features/campaign/CampaignList.tsx'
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
            path: 'campanha/nova',
            lazy: async () => ({ Component: (await import('../features/campaign/NewCampaign.tsx')).NewCampaign }),
          },
          {
            path: 'campanha/:campaignId',
            lazy: async () => ({ Component: (await import('../features/campaign/CampaignHome.tsx')).CampaignHome }),
          },
          {
            path: 'campanha/:campaignId/cenarios',
            lazy: async () => ({ Component: (await import('../features/campaign/ScenarioList.tsx')).ScenarioList }),
          },
          {
            path: 'campanha/:campaignId/baus',
            lazy: async () => ({ Component: (await import('../features/campaign/ChestList.tsx')).ChestList }),
          },
          {
            path: 'campanha/:campaignId/eventos',
            lazy: async () => ({ Component: (await import('../features/campaign/EventList.tsx')).EventList }),
          },
          {
            path: 'campanha/:campaignId/caixas',
            lazy: async () => ({ Component: (await import('../features/campaign/OpeningList.tsx')).OpeningList }),
          },
          {
            path: 'campanha/:campaignId/cidade',
            lazy: async () => ({ Component: (await import('../features/campaign/CityScreen.tsx')).CityScreen }),
          },
          {
            path: 'campanha/:campaignId/santuario',
            lazy: async () => ({ Component: (await import('../features/campaign/SanctuaryScreen.tsx')).SanctuaryScreen }),
          },
          {
            path: 'campanha/:campaignId/combate',
            lazy: async () => ({ Component: (await import('../features/campaign/CampaignCombat.tsx')).CampaignCombat }),
          },
          {
            path: 'personagens',
            lazy: async () => ({ Component: (await import('../features/character/CharactersScreen.tsx')).CharactersScreen }),
          },
          {
            path: 'personagens/novo',
            lazy: async () => ({ Component: (await import('../features/character/NewCharacter.tsx')).NewCharacter }),
          },
          {
            path: 'personagens/:characterId',
            lazy: async () => ({ Component: (await import('../features/character/CharacterSheet.tsx')).CharacterSheet }),
          },
          {
            path: 'personagens/:characterId/aposentadoria',
            lazy: async () => ({ Component: (await import('../features/character/RetirementScreen.tsx')).RetirementScreen }),
          },
          {
            path: 'personagens/:characterId/cartas',
            lazy: async () => ({ Component: (await import('../features/character/HandScreen.tsx')).HandScreen }),
          },
          {
            path: 'personagens/:characterId/loja',
            lazy: async () => ({ Component: (await import('../features/character/ShopScreen.tsx')).ShopScreen }),
          },
          {
            path: 'combate',
            lazy: async () => ({ Component: (await import('../features/scenario/CombatScreen.tsx')).CombatScreen }),
          },
          {
            path: 'combate/avulso',
            lazy: async () => ({ Component: (await import('../features/scenario/OneOffCombat.tsx')).OneOffCombat }),
          },
          {
            path: 'combate/campanha/:campaignId',
            lazy: async () => ({ Component: (await import('../features/campaign/CampaignCombat.tsx')).CampaignCombat }),
          },
          {
            path: 'regras',
            lazy: async () => ({ Component: (await import('../features/reference/RulesScreen.tsx')).RulesLayout }),
            children: [
              {
                index: true,
                lazy: async () => ({ Component: (await import('../features/reference/RulesScreen.tsx')).RulesScreen }),
              },
              {
                path: 'assunto/:topicId',
                lazy: async () => ({ Component: (await import('../features/reference/RulesScreen.tsx')).TopicScreen }),
              },
              {
                path: ':ruleId',
                lazy: async () => ({ Component: (await import('../features/reference/RulesScreen.tsx')).RuleScreen }),
              },
            ],
          },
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
            path: 'campanha/:campaignId/baus/:chestId',
            lazy: async () => ({ Component: (await import('../features/campaign/CampaignChest.tsx')).CampaignChest }),
          },
          {
            path: 'campanha/:campaignId/caixas/:openingId',
            lazy: async () => ({ Component: (await import('../features/campaign/OpeningScreen.tsx')).OpeningScreen }),
          },
          {
            path: 'campanha/:campaignId/eventos/:eventId',
            lazy: async () => ({ Component: (await import('../features/campaign/EventScreen.tsx')).EventScreen }),
          },
          {
            path: 'campanha/:campaignId/compartilhar',
            lazy: async () => ({ Component: (await import('../features/share/ShareScreen.tsx')).ShareScreen }),
          },
          {
            path: 'convite/:inviteId',
            lazy: async () => ({ Component: (await import('../features/share/InviteScreen.tsx')).InviteScreen }),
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
