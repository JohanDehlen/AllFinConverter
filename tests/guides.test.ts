// @ts-ignore
import { describe, it } from 'node:test';
// @ts-ignore
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

const guidePages = [
  {
    file: 'currency-exchange-rates.astro',
    title: 'Currency Exchange Rates Explained: Reference Rates vs Bank Rates',
    footerAdSlotId: 'guide-currency-exchange-rates-footer',
    requiredContent: [
      'What an exchange rate represents',
      'reference rate',
      'European Central Bank',
      'except TARGET closing days',
      'The ECB table uses the euro as its base',
      'USD-based reference rates',
      'may include a spread',
      'Fees may be separate',
      'How should I compare exchange offers?',
      'after its quoted rate and all charges',
      'Is the ECB reference rate necessarily the rate I will receive from my bank or payment provider?',
      'The ECB rate is a comparison benchmark, not a promise of the rate you will receive',
      'Hypothetical example—not a current market rate or an offer',
      'https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/index.en.html',
      'Hypothetical reciprocal-rate example—not a current quote',
      '1 ÷ 1.08 = approximately 0.9259 EUR per USD',
      '100 USD converts to about 92.59 EUR',
      'Hypothetical provider comparison: converting 1,000 USD to EUR',
      '1,000 USD × 0.92 = 920 EUR',
      '920 EUR minus 5 EUR = 915 EUR received',
      '1,000 USD × 0.91 = 910 EUR',
      'Provider A leaves 5 EUR more than Provider B',
      'href="/usd-to-eur/"',
      'href="/how-it-works/"',
    ],
  },
  {
    file: 'bitcoin-prices-across-exchanges.astro',
    title: 'Why Bitcoin Prices Differ Between Exchanges',
    footerAdSlotId: 'guide-bitcoin-prices-across-exchanges-footer',
    requiredContent: [
      'Independent markets, independent quotes',
      'liquidity',
      'volume-weighted average',
      '(P1 × V1 + P2 × V2) / (V1 + V2)',
      'not CoinMarketCap’s full calculation',
      'does not independently collect exchange quotes',
      'https://support.coinmarketcap.com/hc/en-us/articles/360015968632-How-are-prices-calculated-on-CoinMarketCap',
      'every six hours',
      '24-hour age limit',
      'href="/btc-to-usd/"',
      'href="/how-it-works/"',
      'Hypothetical volume-weighted average example—not current market data',
      '(100,000 × 60 + 101,000 × 40) ÷ 100 = $100,400',
      '($100,000 + $101,000) ÷ 2 = $100,500',
      'lower Exchange A price represents more volume',
      'Hypothetical order-book example—not current market data',
      '0.50 BTC available at $100,000 per BTC',
      '0.50 BTC × $100,000 per BTC = $50,000',
      '0.25 BTC × $100,200 per BTC = $25,050',
      'total = $50,000 + $25,050 = $75,050',
      '$75,050 ÷ 0.75 BTC = approximately $100,066.67 per BTC',
      'A displayed market or reference price is not necessarily available for an entire order',
      'Order size',
      'liquidity and timing',
      'Fees add to the cost',
      'slippage is the difference between the expected and actual execution price',
    ],
  },
  {
    file: 'troy-ounce-vs-gram.astro',
    title: 'Troy Ounce vs Gram: How Gold and Silver Prices Are Measured',
    footerAdSlotId: 'guide-troy-ounce-vs-gram-footer',
    requiredContent: [
      'ordinary avoirdupois ounce',
      '31.1034768 grams',
      'divide the per-ounce price by 31.1034768',
      'purity or fine-metal content',
      'Hypothetical worked example—not a current gold or silver price',
      'fabrication',
      'by weight, purity, form, availability, and seller',
      'spreads',
      'taxes',
      'https://gold-api.com',
      'Does a price per gram tell me what a physical item will cost?',
      'https://www.lbma.org.uk/wonders-of-gold/items/the-troy-ounce',
      'href="/gold-to-usd/"',
      'href="/silver-to-usd/"',
      'href="/how-it-works/"',
      'Hypothetical reverse weight-conversion example—not a price quote',
      '100 grams ÷ 31.1034768 = approximately 3.21507 troy ounces',
      'reverse of converting troy ounces into grams',
      'Hypothetical 100-gram reference-value example—not current market data or an offer',
      '100 ÷ 31.1034768 × $2,400 = approximately $7,716.18',
      'not necessarily what a dealer will pay or charge',
      'premiums, spreads, condition, purity, and other costs',
    ],
  },
] as const;

describe('Educational guides', () => {
  it('creates the guides index and all three article route files', () => {
    for (const file of [
      'index.astro',
      ...guidePages.map(({ file }) => file),
    ]) {
      assert.ok(
        existsSync(new URL(`../src/pages/guides/${file}`, import.meta.url)),
        `Expected guide route source: ${file}`
      );
    }
  });

  it('links from the guides index to each article with a useful description', () => {
    const index = readFileSync(new URL('../src/pages/guides/index.astro', import.meta.url), 'utf8');

    assert.match(index, /<h1 class="info-title">Guides<\/h1>/);
    for (const { file, title } of guidePages) {
      const slug = file.replace(/\.astro$/, '');
      assert.ok(index.includes(`href="/guides/${slug}/"`), `Guides index must link to ${slug}`);
      assert.ok(index.includes(title), `Guides index must name ${title}`);
    }
    assert.match(index, /Instantly convert between currencies, cryptocurrencies, and precious metals/);
  });

  it('gives each article a unique title, article metadata, and relevant content and links', () => {
    const titles = new Set(guidePages.map(({ title }) => title));
    assert.equal(titles.size, guidePages.length, 'Article titles must be unique');

    for (const { file, title, requiredContent } of guidePages) {
      const article = readFileSync(new URL(`../src/pages/guides/${file}`, import.meta.url), 'utf8');
      assert.ok(article.includes(`const pageTitle = '${title}';`), `${file} must set its title`);
      assert.match(article, /const pageDescription =\s*'[^']+'/);
      assert.ok(article.includes('<h1 class="info-title">{pageTitle}</h1>'), `${file} must have one clear H1`);
      assert.ok(article.includes('ogType="article"'), `${file} must use article Open Graph metadata`);

      for (const content of requiredContent) {
        assert.ok(article.includes(content), `${file} must include: ${content}`);
      }
    }
  });

  it('adds exactly one configured pre-footer ad placeholder to each article', () => {
    for (const { file, footerAdSlotId } of guidePages) {
      const article = readFileSync(new URL(`../src/pages/guides/${file}`, import.meta.url), 'utf8');
      const adPlaceholders = [...article.matchAll(/<AdPlaceholder\b([\s\S]*?)\/>/g)];

      assert.match(
        article,
        /import AdPlaceholder from '\.\.\/\.\.\/components\/AdPlaceholder\.astro';/,
        `${file} must use the shared AdPlaceholder component`
      );
      assert.equal(adPlaceholders.length, 1, `${file} must contain exactly one ad placeholder`);

      const placeholder = adPlaceholders[0]?.[1] ?? '';
      assert.match(placeholder, new RegExp(`slotId="${footerAdSlotId}"`));
      assert.match(placeholder, /variant="banner"/);
      assert.match(placeholder, /class="ad-banner-footer"/);
      assert.match(article, /<\/article>\s*<AdPlaceholder\b/);
      assert.match(article, /<AdPlaceholder\b[\s\S]*?\/>\s*<\/div>\s*<\/main>\s*<\/BaseLayout>/);
    }
  });

  it('adds a Guides link to the existing footer navigation', () => {
    const footer = readFileSync(new URL('../src/components/Footer.astro', import.meta.url), 'utf8');
    assert.match(footer, /<a href="\/guides\/" class="footer-nav-link">Guides<\/a>/);
  });
});
