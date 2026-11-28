import { describe, expect, it } from 'vitest';
import { getMessages } from '@/shared/i18n';
import { getPortfolioData } from '@/shared/portfolio';

describe('getPortfolioData', () => {
  it('returns display-ready portfolio data from localized messages', () => {
    const messages = getMessages('en');
    const data = getPortfolioData(messages);

    expect(data.profile.name).toBe(messages.portfolio.profile.details.fullName);
    expect(data.experiences[0].title).toBe(messages.portfolio.experiences.hummingbird.title);
    expect(data.experiences[0].companyUrl).toBe('https://hummingbird.rs/');
    expect(data.projects[0].tags).toEqual(['JS', 'Chrome-Extension', 'Webpack', 'Materialize.css']);
    expect(data.contact[0].name).toBe(messages.portfolio.contacts.linkedin);
  });

  it('joins the highlights into the paragraphs the game overlay shows', () => {
    const descriptions = getPortfolioData(getMessages('en')).experiences.map((entry) => entry.description);

    expect(descriptions).toEqual([
      'Built web applications in the financial sector for US clients. Led the implementation of a shared UI design system (Storybook, Theme Provider, Figma tokens). Developed core UI components and ensured WCAG-compliant accessibility. Contributed to innovative features like a finance AI chatbot and real-time collaboration using Liveblocks.',
      'Played a pivotal role in feature development for a social network app (Timeline, Chat, Teams). Collaborated on an apartment reservation app. Developed a custom UI library and enhanced code quality with custom eslint plugins and advanced TypeScript rules. Mentored in React to foster team growth.',
      'Worked on a Recreational Basketball League app. Optimized import algorithm for large data sets (92% faster) and improved team name correction using Levenshtein distance algorithm.',
      'Demonstrator in Object-Oriented-Programming course. Provided assistance to students under the guidance of academic staff.'
    ]);
  });
});
