// @ts-ignore
import { describe, it } from 'node:test';
// @ts-ignore
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { getSupportedAssets, GRAMS_PER_TROY_OUNCE_STR } from '../src/lib/assets.ts';
import { getFeaturedPairs } from '../src/lib/pairs.ts';
import { getHomepagePairGroups } from '../src/lib/pairs.ts';
import {
  createDefaultMockSnapshot,
  isLiveSnapshotAcceptable,
  MAX_SNAPSHOT_AGE_MS,
  type RateSnapshotPayload,
} from '../src/lib/rateSnapshot.ts';
import { createStaticSnapshotResponse } from '../src/pages/api/rates.json.ts';

function createLiveSnapshot(timestamp: number): RateSnapshotPayload {
  const mock = createDefaultMockSnapshot(timestamp);
  const rates = { ...mock.rates, AED: '3.6725' };
  const provenance = Object.fromEntries(
    getSupportedAssets().map((asset) => {
      const sourceId =
        asset.code === 'AED' || asset.code === 'USD'
          ? 'fixed-peg'
          : asset.category === 'fiat'
            ? 'frankfurter'
            : asset.category === 'crypto'
              ? 'coinmarketcap'
              : 'goldapi';

      return [
        asset.code,
        {
          sourceId,
          sourceName: sourceId,
          timestamp,
        },
      ];
    })
  );

  return {
    ...mock,
    providerId: 'allfin-live',
    providerName: 'AllFinConverter Live Composite',
    timestamp,
    isMock: false,
    rates,
    provenance,
  };
}

function getConditionalParagraphs(source: string, condition: string): string[] {
  const escapedCondition = condition.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const pattern = new RegExp(
    `\\{${escapedCondition} && \\(\\s*<p>([\\s\\S]*?)<\\/p>\\s*\\)\\}`,
    'g'
  );
  return [...source.matchAll(pattern)].map((match) => match[1] ?? '');
}

describe('How it works methodology content', () => {
  const methodology = readFileSync(new URL('../src/pages/how-it-works.astro', import.meta.url), 'utf8');

  it('links to the relevant financial guides from existing methodology paragraphs', () => {
    assert.ok(methodology.includes('href="/guides/currency-exchange-rates/"'));
    assert.ok(methodology.includes('href="/guides/bitcoin-prices-across-exchanges/"'));
    assert.ok(methodology.includes('href="/guides/troy-ounce-vs-gram/"'));
  });

  it('explains Big.js arithmetic and its configured division precision without promising exact results', () => {
    assert.match(methodology, /Big\.js/);
    assert.match(methodology, /binary floating-point representation artefacts/i);
    assert.match(methodology, /Division precision is configured to 30 decimal places/);
    assert.match(methodology, /non-terminating decimal result is rounded to that configured precision/i);
    assert.match(methodology, /Rate\(Target\) \/ Rate\(Source\)/);
    assert.doesNotMatch(
      methodology,
      /guaranteeing exact decimal results|zero floating-point drift|exact inverse mathematics|zero loss of accuracy/i
    );
  });

  it('describes fiat, cryptocurrency, and precious-metal data sources and limitations accurately', () => {
    assert.match(methodology, /USD is the normalization base currency, with a rate of 1/);
    assert.match(methodology, /Frankfurter API<\/a> supplies daily ECB-derived reference rates for the other 19 fiat currencies/);
    assert.match(methodology, /fixed-peg reference rate of 1 USD = 3\.6725 AED/);
    assert.match(methodology, /not an AED market rate supplied by Frankfurter/);
    assert.match(methodology, /consumes USD-denominated reference prices supplied by the/);
    assert.match(methodology, /does not independently calculate CoinMarketCap's volume-weighted market price/);
    assert.match(methodology, /not a guaranteed executable exchange or purchase price/);
    assert.match(methodology, /Gold-API<\/a> supplies USD-denominated reference prices/);
    assert.match(methodology, /expressed per troy ounce before quantity-unit conversion/);
    assert.match(methodology, /premiums, fabrication costs, purity, product form, and dealer margins/);

    for (const sourceUrl of [
      'https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/index.en.html',
      'https://support.coinmarketcap.com/hc/en-us/articles/360015968632-How-are-prices-calculated-on-CoinMarketCap',
      'https://www.lbma.org.uk/wonders-of-gold/items/the-troy-ounce',
      'https://centralbank.ae/en/forex-eibor/exchange-rates/',
    ]) {
      assert.ok(methodology.includes(sourceUrl), `Expected methodology source link: ${sourceUrl}`);
    }

    assert.doesNotMatch(methodology, /institutional spot market quotes|Frankfurter API<\/a>[^<]*20 currencies/i);
  });
});

describe('About page publisher and editorial standards', () => {
  const about = readFileSync(new URL('../src/pages/about.astro', import.meta.url), 'utf8');

  it('describes the publisher, its purpose, resources, and conversion limitations', () => {
    assert.match(
      about,
      /AllFinConverter is an online conversion resource covering traditional currencies, cryptocurrencies and precious metals\./
    );
    assert.match(about, /make financial conversions easier to understand and use/);
    assert.match(about, /conversion tools, reference information and practical guides/);
    assert.match(
      about,
      /indicative reference values and may differ from prices offered by banks, brokers, exchanges and other service providers/
    );
    assert.match(
      about,
      /does not provide investment advice, execute transactions, hold funds or operate cryptocurrency wallets/
    );
  });

  it('covers the editorial standards for accuracy, sources, corrections, independence, and financial limits', () => {
    const editorialStandardsStart = about.indexOf('<h2 class="info-section-title">Editorial Standards</h2>');

    assert.notEqual(editorialStandardsStart, -1);
    const editorialStandards = about.slice(editorialStandardsStart);
    assert.match(editorialStandards, /<strong>Accuracy and Clarity:<\/strong>/);
    assert.match(editorialStandards, /check content carefully/i);
    assert.match(editorialStandards, /<strong>Sources and Methodology:<\/strong>/);
    assert.match(editorialStandards, /identify the sources used for reference data and explain how conversion results are calculated/i);
    assert.match(editorialStandards, /<strong>Updates and Corrections:<\/strong>/);
    assert.match(editorialStandards, /When an error is identified, we aim to correct it/);
    assert.match(editorialStandards, /href="\/contact\/"/);
    assert.match(editorialStandards, /<strong>Independence and Transparency:<\/strong>/);
    assert.match(editorialStandards, /do not imply an affiliation or endorsement/);
    assert.match(editorialStandards, /<strong>Financial Limitations:<\/strong>/);
    assert.match(editorialStandards, /not financial or investment advice/);
  });
});

describe('Pair-page contextual guide links', () => {
  const pairPage = readFileSync(new URL('../src/pages/[pair].astro', import.meta.url), 'utf8');

  it('links USD/EUR and EUR/USD only to the currency exchange guide', () => {
    assert.match(pairPage, /const isUsdToEurPair = pair\.fromCode === 'USD' && pair\.toCode === 'EUR';/);
    assert.match(pairPage, /pair\.fromCode === 'EUR' && pair\.toCode === 'USD'/);
    assert.equal((pairPage.match(/href="\/guides\/currency-exchange-rates\/"/g) ?? []).length, 2);
  });

  it('links USD/AED only to the methodology page', () => {
    assert.match(pairPage, /isUsdToAedPair &&/);
    assert.match(pairPage, /<a href="\/how-it-works\/">See how AllFinConverter configures the AED fixed peg<\/a>/);
  });

  it('links BTC/USD and USD/BTC only to the Bitcoin exchange guide', () => {
    assert.match(pairPage, /isBtcToUsdPair &&/);
    assert.match(pairPage, /isUsdToBtcPair &&/);
    assert.equal((pairPage.match(/href="\/guides\/bitcoin-prices-across-exchanges\/"/g) ?? []).length, 2);
  });

  it('links only the approved gold and silver pair pages to the troy-ounce guide', () => {
    assert.match(pairPage, /isGoldToUsdPair &&/);
    assert.match(pairPage, /isUsdToGoldPair &&/);
    assert.match(pairPage, /isSilverGuidePair,\s*type ConversionPair/);
    assert.match(pairPage, /const showSilverGuideLink = isSilverGuidePair\(pair\.fromCode, pair\.toCode\);/);
    assert.match(pairPage, /\{showSilverGuideLink && \(/);
    assert.doesNotMatch(pairPage, /pair\.fromCode === 'XAG' \|\| pair\.toCode === 'XAG'/);
    assert.ok((pairPage.match(/href="\/guides\/troy-ounce-vs-gram\/"/g) ?? []).length >= 3);
  });

  it('adds the Korean won explanation only to KRW/USD', () => {
    assert.match(pairPage, /const isKrwToUsdPair = pair\.fromCode === 'KRW' && pair\.toCode === 'USD';/);
    assert.match(pairPage, /\{isKrwToUsdPair && \(/);
    assert.match(pairPage, /South Korean won \(KRW\)/);
    assert.match(pairPage, /historic subunit was the jeon/i);
    assert.match(pairPage, /Bank, card, ATM and money-transfer providers may apply exchange-rate spreads or fees/i);
    assert.match(pairPage, /not a guaranteed amount received/i);
  });

  it('shows and wires the four KRW shortcuts only for the KRW/USD converter', () => {
    const converter = readFileSync(new URL('../src/components/Converter.astro', import.meta.url), 'utf8');

    assert.match(converter, /const showKrwShortcuts = isPairPage && initialFrom === 'KRW' && initialTo === 'USD';/);
    assert.match(converter, /data-krw-amount="1000">₩1,000<\/button>/);
    assert.match(converter, /data-krw-amount="10000">₩10,000<\/button>/);
    assert.match(converter, /data-krw-amount="100000">₩100,000<\/button>/);
    assert.match(converter, /data-krw-amount="1000000">₩1,000,000<\/button>/);
    assert.match(converter, /amountFrom\.value = amount;/);
    assert.match(converter, /activeSide = 'from';/);
    assert.match(converter, /assetFrom\.value !== 'KRW' \|\| assetTo\.value !== 'USD'/);
  });
});

describe('Static snapshot metadata and expiry', () => {
  it('renders crawlable homepage links for the selected existing pair routes', () => {
    const homepage = readFileSync(new URL('../src/pages/index.astro', import.meta.url), 'utf8');
    const groups = getHomepagePairGroups();

    assert.match(homepage, /<h2 id="homepage-pairs-heading" class="homepage-pairs-heading">Explore Popular Conversions<\/h2>/);
    assert.match(homepage, /Explore popular currency, cryptocurrency and precious-metal conversions/);
    assert.match(homepage, /<a href=\{`\/\$\{pair\.slug\}\/`\}>/);
    assert.deepEqual(groups.map((group) => group.title), [
      'Currency conversions',
      'Cryptocurrency conversions',
      'Precious-metal conversions',
    ]);

    const slugs = groups.flatMap((group) => group.pairs.map((pair) => pair.slug));
    assert.equal(new Set(slugs).size, slugs.length);
    assert.ok(groups.every((group) => group.pairs.length > 0));
  });

  it('includes the homepage editorial examples, conversion guidance, and existing guide links', () => {
    const homepage = readFileSync(new URL('../src/pages/index.astro', import.meta.url), 'utf8');

    assert.match(homepage, /<section class="homepage-editorial" aria-labelledby="conversion-guidance-heading">/);
    assert.match(homepage, /<h2 id="conversion-guidance-heading" class="homepage-editorial-heading">Using AllFinConverter<\/h2>/);

    for (const heading of ['Travel', 'International payments', 'Bitcoin', 'Precious metals']) {
      assert.match(homepage, new RegExp(`<h4>${heading}<\\/h4>`));
    }

    assert.match(
      homepage,
      /An indicative or reference rate describes the value relationship used to calculate the result\./
    );
    assert.match(homepage, /class="homepage-asset-guidance"/);
    assert.match(homepage, /Choosing what to convert/);

    for (const [destination, label] of [
      ['/guides/currency-exchange-rates/', 'reference and bank exchange-rate differences'],
      ['/guides/bitcoin-prices-across-exchanges/', 'why Bitcoin prices differ between exchanges'],
      ['/guides/troy-ounce-vs-gram/', 'how troy ounces and grams are related'],
    ]) {
      assert.match(homepage, new RegExp(`<a href="${destination}">${label}<\\/a>`));
    }
  });

  it('uses the absolute branded social image and descriptive alternative text by default', () => {
    const layout = readFileSync(new URL('../src/layouts/BaseLayout.astro', import.meta.url), 'utf8');

    assert.match(layout, /ogImage = '\/social-preview\.png'/);
    assert.match(layout, /ogImageAlt = 'AllFinConverter — Currency, Crypto and Precious Metals Converter'/);
    assert.match(layout, /new URL\(ogImage, Astro\.site \?\? 'https:\/\/allfinconverter\.com'\)\.href/);
    assert.match(layout, /property="og:image" content=\{resolvedOgImage\}/);
    assert.match(layout, /name="twitter:image" content=\{resolvedOgImage\}/);
    assert.match(layout, /property="og:image:alt" content=\{ogImageAlt\}/);
    assert.match(layout, /name="twitter:image:alt" content=\{ogImageAlt\}/);
    assert.match(layout, /name="twitter:card" content="summary_large_image"/);
    assert.match(layout, /property="og:image:width" content="1200"/);
    assert.match(layout, /property="og:image:height" content="630"/);
  });

  it('adds generation and 24-hour expiry metadata without dropping snapshot fields', async () => {
    const now = Date.now();
    const snapshot = createLiveSnapshot(now);
    const response = createStaticSnapshotResponse(snapshot, now);
    const result = await response.json() as RateSnapshotPayload;

    assert.equal(result.isMock, false);
    assert.deepEqual(result.provenance, snapshot.provenance);
    assert.deepEqual(result.rates, snapshot.rates);
    assert.deepEqual(result.staticMetadata, {
      generationTimestamp: snapshot.timestamp,
      expiryTimestamp: snapshot.timestamp + MAX_SNAPSHOT_AGE_MS,
      deliveryMode: 'static',
      revalidatesAtRequestTime: false,
    });
  });

  it('serves expired production snapshots only as explicitly marked mock fallback data', async () => {
    const now = Date.now();
    const expired = createLiveSnapshot(now - MAX_SNAPSHOT_AGE_MS - 1);
    const response = createStaticSnapshotResponse(expired, now);
    const result = await response.json() as RateSnapshotPayload;

    assert.equal(result.isMock, true);
    assert.equal(result.staticMetadata?.generationTimestamp, now);
    assert.equal(result.staticMetadata?.expiryTimestamp, now + MAX_SNAPSHOT_AGE_MS);
  });

  it('rejects a static snapshot in browser live validation after its expiry', () => {
    const now = Date.now();
    const snapshot = createLiveSnapshot(now);
    const response = {
      ...snapshot,
      staticMetadata: {
        generationTimestamp: now,
        expiryTimestamp: now + MAX_SNAPSHOT_AGE_MS,
        deliveryMode: 'static' as const,
        revalidatesAtRequestTime: false as const,
      },
    };

    assert.equal(isLiveSnapshotAcceptable(response, { now }), true);
    assert.equal(isLiveSnapshotAcceptable(response, { now: now + MAX_SNAPSHOT_AGE_MS + 1 }), false);
  });

  it('renders a neutral checking state until browser validation', () => {
    const converter = readFileSync(new URL('../src/components/Converter.astro', import.meta.url), 'utf8');
    const pairPage = readFileSync(new URL('../src/pages/[pair].astro', import.meta.url), 'utf8');
    const footer = readFileSync(new URL('../src/components/Footer.astro', import.meta.url), 'utf8');
    const initialMarkup = converter.slice(converter.indexOf('<section'), converter.indexOf('<script>'));

    assert.match(initialMarkup, /class="checking-badge"/);
    assert.match(initialMarkup, /aria-label="Checking rates"/);
    assert.match(initialMarkup, /<span id="rate-badge-text">Checking rates…<\/span>/);
    assert.match(initialMarkup, /id="amount-to"[\s\S]*?value=""[\s\S]*?placeholder="—"/);
    assert.match(initialMarkup, /id="summary-headline" class="summary-calculation">—<\/span>/);
    assert.match(initialMarkup, /id="summary-subtext" class="summary-disclaimer"><\/p>/);
    assert.doesNotMatch(initialMarkup, /Demo rates|fictional development rates|1 USD = 0\.92 EUR/);
    assert.doesNotMatch(converter, /data-initial-snapshot|loadBuildSnapshot/);
    assert.doesNotMatch(pairPage, /loadBuildSnapshot|isLiveRate|live-badge/);
    assert.match(pairPage, /Use the interactive converter above to calculate conversions/);
    assert.match(pairPage, /shows validated live reference rates when available and clearly indicates demo mode otherwise/);
    assert.match(pairPage, /<p class="related-pairs-subheading">Related conversions<\/p>/);
    assert.doesNotMatch(pairPage, /popular conversion/i);
    assert.doesNotMatch(pairPage, /Direct Rate \(Demo\)|Inverse Rate \(Demo\)|formattedUnitRate|formattedInverseRate/);
    assert.match(footer, /<p class="footer-note"><\/p>/);
    assert.doesNotMatch(footer, /Live reference rates/);
    assert.match(converter, /footerRateStatus\.textContent = isSnapshot/);
    assert.match(converter, /if \(isCheckingRates\) \{/);
    assert.match(converter, /isCheckingRates = false;/);
  });

  it('renders the metal explanation before asset details and the overview after them', () => {
    const pairPage = readFileSync(new URL('../src/pages/[pair].astro', import.meta.url), 'utf8');
    const normalize = (text: string) => text.replace(/\s+/g, ' ').trim();

    assert.match(pairPage, /const isMetalPair = pair\.fromAsset\.category === 'metal' \|\| pair\.toAsset\.category === 'metal';/);
    assert.match(pairPage, /import \{ GRAMS_PER_TROY_OUNCE_STR \} from '\.\.\/lib\/assets\.ts'/);

    const metalExplanation = getConditionalParagraphs(pairPage, 'isMetalPair')[0];
    assert.ok(metalExplanation);
    assert.equal(GRAMS_PER_TROY_OUNCE_STR, '31.1034768');
    assert.match(metalExplanation, /reference prices are expressed in USD per troy ounce/i);
    assert.match(metalExplanation, /One troy ounce equals \{GRAMS_PER_TROY_OUNCE_STR\} grams/);
    assert.match(metalExplanation, /unit selector to view a metal quantity in grams/i);
    assert.match(
      metalExplanation,
      /not a retail buying or selling price for a physical coin, bar, or piece of jewellery/i
    );
    assert.match(metalExplanation, /premiums, fabrication costs, and dealer margins/i);

    const overviewMatches = [...pairPage.matchAll(/\{(!?isMetalPair) && \(\s*<p>\s*([\s\S]*?)\s*<\/p>\s*\)/g)];
    const expectedOverview =
      'Use the interactive converter above to calculate conversions. It shows validated live reference rates when available and clearly indicates demo mode otherwise.';
    const nonMetalOverview = overviewMatches.find(
      ([, condition, content]) => condition === '!isMetalPair' && normalize(content) === expectedOverview
    );
    const metalOverview = overviewMatches.find(
      ([, condition, content]) => condition === 'isMetalPair' && normalize(content) === expectedOverview
    );
    assert.ok(nonMetalOverview);
    assert.ok(metalOverview);
    assert.equal(normalize(nonMetalOverview[2]), expectedOverview);
    assert.equal(normalize(metalOverview[2]), expectedOverview);

    const assetDetailsIndex = pairPage.indexOf('<div class="pair-assets-info">');
    assert.ok(pairPage.indexOf(metalExplanation) < assetDetailsIndex);
    assert.ok(nonMetalOverview.index < assetDetailsIndex, 'non-metal overview must remain before asset details');
    assert.ok(assetDetailsIndex < metalOverview.index, 'metal overview must follow asset details');
  });

  it('uses the approved overview wording and avoids conflicting metal-only overview copy', () => {
    const pairPage = readFileSync(new URL('../src/pages/[pair].astro', import.meta.url), 'utf8');

    assert.match(
      pairPage,
      /<p>\s*Use the interactive converter above to calculate conversions\. It shows validated live reference rates when available and clearly indicates demo mode otherwise\.\s*<\/p>/
    );
    assert.doesNotMatch(pairPage, /Precious metals are represented as reference assets in this development version\./);

    const preciousMetalPairSlugs = getFeaturedPairs()
      .filter((pair) => pair.fromAsset.category === 'metal' || pair.toAsset.category === 'metal')
      .map((pair) => pair.slug)
      .sort();
    assert.deepEqual(preciousMetalPairSlugs, [
      'gold-to-usd',
      'silver-to-usd',
      'usd-to-gold',
      'usd-to-silver',
    ]);
  });

  it('shows category explanations for the matching existing pair types', () => {
    const pairPage = readFileSync(new URL('../src/pages/[pair].astro', import.meta.url), 'utf8');
    const featuredPairs = getFeaturedPairs();
    const categoryCounts = {
      fiatToFiat: featuredPairs.filter(
        (pair) => pair.fromAsset.category === 'fiat' && pair.toAsset.category === 'fiat'
      ).length,
      cryptoToFiat: featuredPairs.filter(
        (pair) => pair.fromAsset.category === 'crypto' && pair.toAsset.category === 'fiat'
      ).length,
      fiatToCrypto: featuredPairs.filter(
        (pair) => pair.fromAsset.category === 'fiat' && pair.toAsset.category === 'crypto'
      ).length,
      metalToFiat: featuredPairs.filter(
        (pair) => pair.fromAsset.category === 'metal' && pair.toAsset.category === 'fiat'
      ).length,
      fiatToMetal: featuredPairs.filter(
        (pair) => pair.fromAsset.category === 'fiat' && pair.toAsset.category === 'metal'
      ).length,
    };

    assert.deepEqual(categoryCounts, {
      fiatToFiat: 39,
      cryptoToFiat: 5,
      fiatToCrypto: 5,
      metalToFiat: 2,
      fiatToMetal: 2,
    });

    for (const [condition, declaration] of [
      ['isFiatPair', /const isFiatPair = pair\.fromAsset\.category === 'fiat' && pair\.toAsset\.category === 'fiat';/],
      ['isCryptoToFiatPair', /const isCryptoToFiatPair = pair\.fromAsset\.category === 'crypto' && pair\.toAsset\.category === 'fiat';/],
      ['isFiatToCryptoPair', /const isFiatToCryptoPair = pair\.fromAsset\.category === 'fiat' && pair\.toAsset\.category === 'crypto';/],
      ['isCryptoPair', /const isCryptoPair = pair\.fromAsset\.category === 'crypto' \|\| pair\.toAsset\.category === 'crypto';/],
    ] as const) {
      assert.match(pairPage, declaration);
      assert.ok(
        getConditionalParagraphs(pairPage, condition).length > 0,
        `${condition} must render an explanation`
      );
    }

    const fiatExplanation = getConditionalParagraphs(pairPage, 'isFiatPair')[0];
    assert.match(fiatExplanation, /amount in \{pair\.fromCode\} to an indicative amount in \{pair\.toCode\}/);
    assert.match(fiatExplanation, /reverse direction starts with \{pair\.toCode\}/);
    assert.match(
      fiatExplanation,
      /reference rates may differ from rates offered by banks, card providers, or exchange services/i
    );
    assert.match(fiatExplanation, /sources and publication schedules vary by currency/i);
    assert.match(fiatExplanation, /cross-rate is derived from their USD-based reference rates/i);

    const cryptoExplanation = getConditionalParagraphs(pairPage, 'isCryptoPair')[0];
    assert.match(cryptoExplanation, /markets trade continuously/i);
    assert.match(cryptoExplanation, /indicative conversion/i);
    assert.match(cryptoExplanation, /not a guaranteed exchange execution or purchase price/i);
    assert.match(
      getConditionalParagraphs(pairPage, 'isCryptoToFiatPair')[0],
      /entered \{pair\.fromCode\} amount is converted to an indicative \{pair\.toCode\} value/
    );
    assert.match(
      getConditionalParagraphs(pairPage, 'isFiatToCryptoPair')[0],
      /entered \{pair\.fromCode\} amount is converted to an indicative \{pair\.toCode\} equivalent/
    );
  });

  it('limits selected explanations to their intended pair directions', () => {
    const pairPage = readFileSync(new URL('../src/pages/[pair].astro', import.meta.url), 'utf8');
    const featuredPairs = getFeaturedPairs();
    const selectedPairs = [
      {
        condition: 'isUsdToEurPair',
        from: 'USD',
        to: 'EUR',
        content: /entered amount is in US dollars and the estimate is in euros[\s\S]*EUR-to-USD page reverses the direction/,
      },
      {
        condition: 'isUsdToAedPair',
        from: 'USD',
        to: 'AED',
        content: /configured fixed reference rate of 1 USD = 3\.6725 AED[\s\S]*not a Frankfurter rate/,
      },
      {
        condition: 'isBtcToUsdPair',
        from: 'BTC',
        to: 'USD',
        content: /estimates the dollar value of the entered Bitcoin amount[\s\S]*proceeds of a future sale/,
      },
      {
        condition: 'isUsdToBtcPair',
        from: 'USD',
        to: 'BTC',
        content: /estimates the Bitcoin equivalent of the entered dollar amount[\s\S]*not a promise/,
      },
      {
        condition: 'isGoldToUsdPair',
        from: 'XAU',
        to: 'USD',
        content: /entered gold quantity is valued using a USD-per-troy-ounce reference price[\s\S]*underlying reference is still per troy ounce/,
      },
      {
        condition: 'isUsdToGoldPair',
        from: 'USD',
        to: 'XAU',
        content: /dollar amount is converted to an indicative gold quantity[\s\S]*does not guarantee/,
      },
      {
        condition: 'isNzdToZarPair',
        from: 'NZD',
        to: 'ZAR',
        content: /South African rand value of New Zealand dollar amounts[\s\S]*travel expenses/,
      },
    ] as const;

    for (const { condition, from, to, content } of selectedPairs) {
      assert.match(
        pairPage,
        new RegExp(`const ${condition} = pair\\.fromCode === '${from}' && pair\\.toCode === '${to}';`)
      );
      assert.ok(
        featuredPairs.some((pair) => pair.fromCode === from && pair.toCode === to),
        `Expected existing featured pair ${from} to ${to}`
      );
      const explanation = getConditionalParagraphs(pairPage, condition)[0];
      assert.ok(explanation, `${condition} must have a pair-specific explanation`);
      assert.match(explanation, content);
    }
  });

  it('preserves the existing pair routes and metadata bindings', () => {
    const pairPage = readFileSync(new URL('../src/pages/[pair].astro', import.meta.url), 'utf8');
    const featuredPairs = getFeaturedPairs();

    assert.equal(featuredPairs.length, 53);
    assert.equal(new Set(featuredPairs.map((pair) => pair.slug)).size, 53);
    assert.match(pairPage, /const pairs = getFeaturedPairs\(\)/);
    assert.match(pairPage, /params: \{ pair: pair\.slug \}/);
    assert.match(pairPage, /props: \{ pair \}/);
    assert.match(pairPage, /title=\{pair\.title\}/);
    assert.match(pairPage, /description=\{pair\.description\}/);
    assert.match(pairPage, /canonicalUrl=\{canonicalUrl\}/);
    assert.match(pairPage, /structuredData=\{structuredData\}/);
  });

  it('sets the converter default opening amount to one', () => {
    const converter = readFileSync(new URL('../src/components/Converter.astro', import.meta.url), 'utf8');

    assert.match(converter, /initialAmount = '1'/);
    assert.match(converter, /value=\{initialAmount\}/);
  });
});
