/**
 * Lazy registry of CMS Mods for public pages.
 *
 * Importing `ModComponents` from `./index` pulls every Mod (and its heavy
 * dependencies) into the client bundle of every public route. This registry
 * code-splits each Mod, so a page only downloads the chunks of the Mods it
 * actually renders. The editor keeps using `./index` (configs + components).
 *
 * Keep the keys in sync with `ModComponents` in `./index`.
 */

import dynamic from 'next/dynamic';
import type { ComponentType } from 'react';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type ModComponent = ComponentType<any>;

export const LazyModComponents: Record<string, ModComponent> = {
  Hero: dynamic(() => import('./Hero/Hero')),
  HeroMission: dynamic(() => import('./HeroMission/HeroMission')),
  HeroWithAnimation: dynamic(() => import('./HeroWithAnimation/HeroWithAnimation')),
  HeroStructure: dynamic(() =>
    import('./HeroStructure/HeroStructure').then((m) => m.HeroStructure),
  ),
  EventsSection: dynamic(() => import('./EventsSection/EventsSection')),
  Testimonials: dynamic(() => import('./Testimonials/Testimonials')),
  EvangelizationActions: dynamic(() => import('./EvangelizationActions/EvangelizationActions')),
  ProjectsShowcase: dynamic(() => import('./ProjectsShowcase/ProjectsShowcase')),
  TextIntro: dynamic(() => import('./TextIntro/TextIntro').then((m) => m.TextIntro)),
  TextWithAnimation: dynamic(() =>
    import('./TextWithAnimation/TextWithAnimation').then((m) => m.TextWithAnimation),
  ),
  TextImageAnimation: dynamic(() => import('./TextImageAnimation/TextImageAnimation')),
  PillarsGrid: dynamic(() => import('./PillarsGrid/PillarsGrid').then((m) => m.PillarsGrid)),
  SectionsGrid: dynamic(() => import('./SectionsGrid/SectionsGrid').then((m) => m.SectionsGrid)),
  CallToAction: dynamic(() => import('./CallToAction/CallToAction').then((m) => m.CallToAction)),
  OurLadyHeader: dynamic(() =>
    import('./OurLadyHeader/OurLadyHeader').then((m) => m.OurLadyHeader),
  ),
  InfographicGrid: dynamic(() =>
    import('./InfographicGrid/InfographicGrid').then((m) => m.InfographicGrid),
  ),
  VocationalBanner: dynamic(() => import('./VocationalBanner/VocationalBanner')),
  TextWithQuote: dynamic(() => import('./TextWithQuote/TextWithQuote')),
  FormationStages: dynamic(() => import('./FormationStages/FormationStages')),
  QualitiesList: dynamic(() => import('./QualitiesList/QualitiesList')),
  VocationalContactForm: dynamic(() => import('./VocationalContactForm/VocationalContactForm')),
  ActionsGrid: dynamic(() => import('./ActionsGrid/ActionsGrid').then((m) => m.ActionsGrid)),
  ContactSection: dynamic(() => import('./ContactSection/ContactSection')),
  LocationSection: dynamic(() => import('./LocationSection/LocationSection')),
  SocialLinksSection: dynamic(() => import('./SocialLinksSection/SocialLinksSection')),
  PixMod: dynamic(() => import('./PixMod/PixMod')),
};
