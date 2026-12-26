import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { BUILT_IN_VERBS } from '../src/data/verbs.ts';
import {
  applyRuleChain,
  buildRubyTokens,
  detectVerbHints,
  generateVerbForms,
  getAvailableNextRules,
} from '../src/lib/verbConjugator.ts';
import {
  explainBaseVerb,
  explainConjugationSteps,
  RULE_BUNPOU_IDS,
} from '../src/lib/verbExplain.ts';
import type { RuleId, VerbEntry } from '../src/types/verbs.ts';

function getVerb(kanji: string): VerbEntry {
  const found = BUILT_IN_VERBS.find((v) => v.kanji === kanji);
  assert.ok(found, `Verb ${kanji} must exist in BUILT_IN_VERBS`);
  return found;
}

function formText(verb: VerbEntry, chain: RuleId[]): string {
  const res = applyRuleChain(verb, chain);
  assert.ok(res, `Expected ${verb.kanji} + [${chain.join(', ')}] to succeed`);
  return res.kanji;
}

describe('Conjugation Engine: All 9 Godan endings (Basic & Voice)', () => {
  const samples: Array<{
    kanji: string;
    masu: string;
    nai: string;
    ta: string;
    te: string;
    ba: string;
    tara: string;
    vol: string;
    imp: string;
    proh: string;
    zu: string;
    pot: string;
    pas: string;
    caus: string;
    cpas: string;
  }> = [
    {
      kanji: '買う',
      masu: '買います',
      nai: '買わない',
      ta: '買った',
      te: '買って',
      ba: '買えば',
      tara: '買ったら',
      vol: '買おう',
      imp: '買え',
      proh: '買うな',
      zu: '買わず',
      pot: '買える',
      pas: '買われる',
      caus: '買わせる',
      cpas: '買わされる',
    },
    {
      kanji: '書く',
      masu: '書きます',
      nai: '書かない',
      ta: '書いた',
      te: '書いて',
      ba: '書けば',
      tara: '書いたら',
      vol: '書こう',
      imp: '書け',
      proh: '書くな',
      zu: '書かず',
      pot: '書ける',
      pas: '書かれる',
      caus: '書かせる',
      cpas: '書かされる',
    },
    {
      kanji: '泳ぐ',
      masu: '泳ぎます',
      nai: '泳がない',
      ta: '泳いだ',
      te: '泳いで',
      ba: '泳げば',
      tara: '泳いだら',
      vol: '泳ごう',
      imp: '泳げ',
      proh: '泳ぐな',
      zu: '泳がず',
      pot: '泳げる',
      pas: '泳がれる',
      caus: '泳がせる',
      cpas: '泳がされる',
    },
    {
      kanji: '話す',
      masu: '話します',
      nai: '話さない',
      ta: '話した',
      te: '話して',
      ba: '話せば',
      tara: '話したら',
      vol: '話そう',
      imp: '話せ',
      proh: '話すな',
      zu: '話さず',
      pot: '話せる',
      pas: '話される',
      caus: '話させる',
      cpas: '話させられる',
    },
    {
      kanji: '待つ',
      masu: '待ちます',
      nai: '待たない',
      ta: '待った',
      te: '待って',
      ba: '待てば',
      tara: '待ったら',
      vol: '待とう',
      imp: '待て',
      proh: '待つな',
      zu: '待たず',
      pot: '待てる',
      pas: '待たれる',
      caus: '待たせる',
      cpas: '待たされる',
    },
    {
      kanji: '死ぬ',
      masu: '死にます',
      nai: '死なない',
      ta: '死んだ',
      te: '死んで',
      ba: '死ねば',
      tara: '死んだら',
      vol: '死のう',
      imp: '死ね',
      proh: '死ぬな',
      zu: '死なず',
      pot: '死ねる',
      pas: '死なれる',
      caus: '死なせる',
      cpas: '死なされる',
    },
    {
      kanji: '遊ぶ',
      masu: '遊びます',
      nai: '遊ばない',
      ta: '遊んだ',
      te: '遊んで',
      ba: '遊べば',
      tara: '遊んだら',
      vol: '遊ぼう',
      imp: '遊べ',
      proh: '遊ぶな',
      zu: '遊ばず',
      pot: '遊べる',
      pas: '遊ばれる',
      caus: '遊ばせる',
      cpas: '遊ばされる',
    },
    {
      kanji: '読む',
      masu: '読みます',
      nai: '読まない',
      ta: '読んだ',
      te: '読んで',
      ba: '読めば',
      tara: '読んだら',
      vol: '読もう',
      imp: '読め',
      proh: '読むな',
      zu: '読まず',
      pot: '読める',
      pas: '読まれる',
      caus: '読ませる',
      cpas: '読まされる',
    },
    {
      kanji: '分かる',
      masu: '分かります',
      nai: '分からない',
      ta: '分かった',
      te: '分かって',
      ba: '分かれば',
      tara: '分かったら',
      vol: '分かろう',
      imp: '分かれ',
      proh: '分かるな',
      zu: '分からず',
      pot: '分かれる',
      pas: '分かられる',
      caus: '分からせる',
      cpas: '分からされる',
    },
  ];

  for (const s of samples) {
    it(`conjugates Godan ${s.kanji} accurately`, () => {
      const v = getVerb(s.kanji);
      assert.equal(formText(v, ['dictionary']), s.kanji);
      assert.equal(formText(v, ['masu']), s.masu);
      assert.equal(formText(v, ['nai']), s.nai);
      assert.equal(formText(v, ['ta']), s.ta);
      assert.equal(formText(v, ['te']), s.te);
      assert.equal(formText(v, ['ba']), s.ba);
      assert.equal(formText(v, ['tara']), s.tara);
      assert.equal(formText(v, ['volitional']), s.vol);
      assert.equal(formText(v, ['imperative']), s.imp);
      assert.equal(formText(v, ['prohibitive']), s.proh);
      assert.equal(formText(v, ['zu']), s.zu);
      assert.equal(formText(v, ['potential']), s.pot);
      assert.equal(formText(v, ['passive']), s.pas);
      assert.equal(formText(v, ['causative']), s.caus);
      assert.equal(formText(v, ['causative_passive']), s.cpas);
    });
  }
});

describe('Conjugation Engine: Ichidan, する, 来る', () => {
  it('conjugates Ichidan 食べる', () => {
    const v = getVerb('食べる');
    assert.equal(formText(v, ['masu']), '食べます');
    assert.equal(formText(v, ['nai']), '食べない');
    assert.equal(formText(v, ['ta']), '食べた');
    assert.equal(formText(v, ['te']), '食べて');
    assert.equal(formText(v, ['ba']), '食べれば');
    assert.equal(formText(v, ['tara']), '食べたら');
    assert.equal(formText(v, ['volitional']), '食べよう');
    assert.equal(formText(v, ['imperative']), '食べろ');
    assert.equal(formText(v, ['prohibitive']), '食べるな');
    assert.equal(formText(v, ['zu']), '食べず');
    assert.equal(formText(v, ['potential']), '食べられる');
    assert.equal(formText(v, ['passive']), '食べられる');
    assert.equal(formText(v, ['causative']), '食べさせる');
    assert.equal(formText(v, ['causative_passive']), '食べさせられる');
  });

  it('conjugates Suru する and 勉強する', () => {
    const suru = getVerb('する');
    assert.equal(formText(suru, ['masu']), 'します');
    assert.equal(formText(suru, ['nai']), 'しない');
    assert.equal(formText(suru, ['ta']), 'した');
    assert.equal(formText(suru, ['te']), 'して');
    assert.equal(formText(suru, ['ba']), 'すれば');
    assert.equal(formText(suru, ['volitional']), 'しよう');
    assert.equal(formText(suru, ['imperative']), 'しろ');
    assert.equal(formText(suru, ['zu']), 'せず');
    assert.equal(formText(suru, ['potential']), 'できる');
    assert.equal(formText(suru, ['passive']), 'される');
    assert.equal(formText(suru, ['causative']), 'させる');
    assert.equal(formText(suru, ['causative_passive']), 'させられる');

    const benkyou = getVerb('勉強する');
    assert.equal(formText(benkyou, ['potential']), '勉強できる');
    assert.equal(formText(benkyou, ['zu']), '勉強せず');
    assert.equal(formText(benkyou, ['causative']), '勉強させる');
  });

  it('conjugates Kuru 来る and 持って来る with exact readings', () => {
    const kuru = getVerb('来る');
    assert.equal(applyRuleChain(kuru, ['masu'])?.reading, 'きます');
    assert.equal(applyRuleChain(kuru, ['nai'])?.reading, 'こない');
    assert.equal(applyRuleChain(kuru, ['ta'])?.reading, 'きた');
    assert.equal(applyRuleChain(kuru, ['te'])?.reading, 'きて');
    assert.equal(applyRuleChain(kuru, ['ba'])?.reading, 'くれば');
    assert.equal(applyRuleChain(kuru, ['volitional'])?.reading, 'こよう');
    assert.equal(applyRuleChain(kuru, ['imperative'])?.reading, 'こい');
    assert.equal(applyRuleChain(kuru, ['zu'])?.reading, 'こず');
    assert.equal(applyRuleChain(kuru, ['potential'])?.reading, 'こられる');
    assert.equal(applyRuleChain(kuru, ['causative'])?.reading, 'こさせる');
    assert.equal(applyRuleChain(kuru, ['causative_passive'])?.reading, 'こさせられる');

    const motte = getVerb('持って来る');
    assert.equal(applyRuleChain(motte, ['nai'])?.kanji, '持って来ない');
    assert.equal(applyRuleChain(motte, ['nai'])?.reading, 'もってこない');
  });
});

describe('Conjugation Engine: All Required Exceptions', () => {
  it('handles 行く exception (って / った)', () => {
    const iku = getVerb('行く');
    assert.equal(formText(iku, ['te']), '行って');
    assert.equal(formText(iku, ['ta']), '行った');
    assert.equal(formText(iku, ['tara']), '行ったら');
    assert.equal(formText(iku, ['masu']), '行きます');
  });

  it('handles ある exception (ない / あらず / なければならない)', () => {
    const aru = getVerb('ある');
    assert.equal(formText(aru, ['nai']), 'ない');
    assert.equal(formText(aru, ['zu']), 'あらず');
    assert.equal(formText(aru, ['ta']), 'あった');
    assert.equal(formText(aru, ['nakereba_naranai']), 'なければならない');
    assert.equal(applyRuleChain(aru, ['potential']), null);
    assert.equal(applyRuleChain(aru, ['imperative']), null);
  });

  it('handles 問う exception (問うて / 問うた / 問うたら)', () => {
    const tou = getVerb('問う');
    assert.equal(formText(tou, ['te']), '問うて');
    assert.equal(formText(tou, ['ta']), '問うた');
    assert.equal(formText(tou, ['tara']), '問うたら');
    assert.equal(formText(tou, ['nai']), '問わない');
  });

  it('handles honorific -る exceptions (いらっしゃる, くださる, おっしゃる, なさる, ござる)', () => {
    assert.equal(formText(getVerb('いらっしゃる'), ['masu']), 'いらっしゃいます');
    assert.equal(formText(getVerb('いらっしゃる'), ['imperative']), 'いらっしゃい');
    assert.equal(formText(getVerb('くださる'), ['masu']), 'くださいます');
    assert.equal(formText(getVerb('くださる'), ['imperative']), 'ください');
    assert.equal(formText(getVerb('おっしゃる'), ['masu']), 'おっしゃいます');
    assert.equal(formText(getVerb('おっしゃる'), ['imperative']), 'おっしゃい');
    assert.equal(formText(getVerb('なさる'), ['masu']), 'なさいます');
    assert.equal(formText(getVerb('なさる'), ['imperative']), 'なさい');
    assert.equal(formText(getVerb('ござる'), ['masu']), 'ございます');
    assert.equal(applyRuleChain(getVerb('ござる'), ['imperative']), null);
  });

  it('handles くれる exception (くれ)', () => {
    const kureru = getVerb('くれる');
    assert.equal(formText(kureru, ['imperative']), 'くれ');
    assert.equal(formText(kureru, ['te']), 'くれて');
    assert.equal(formText(kureru, ['nai']), 'くれない');
  });

  it('handles Godan mirip Ichidan (帰る, 入る, 走る, 切る, 知る)', () => {
    const tests: Array<[string, string, string, string]> = [
      ['帰る', '帰らない', '帰って', '帰れる'],
      ['入る', '入らない', '入って', '入れる'],
      ['走る', '走らない', '走って', '走れる'],
      ['切る', '切らない', '切って', '切れる'],
      ['知る', '知らない', '知って', '知れる'],
    ];
    for (const [k, nai, te, pot] of tests) {
      const v = getVerb(k);
      assert.equal(formText(v, ['nai']), nai);
      assert.equal(formText(v, ['te']), te);
      assert.equal(formText(v, ['potential']), pot);
    }
  });
});

describe('Conjugation Engine: Advanced, Keigo & Stacked 4-Layer Forms', () => {
  it('generates all advanced forms on 待つ and 食べる', () => {
    const matsu = getVerb('待つ');
    const taberu = getVerb('食べる');
    const kaku = getVerb('書く');

    assert.equal(formText(matsu, ['te_iru']), '待っている');
    assert.equal(formText(kaku, ['te_aru']), '書いてある');
    assert.equal(formText(matsu, ['te_oku']), '待っておく');
    assert.equal(formText(matsu, ['te_shimau']), '待ってしまう');
    assert.equal(formText(matsu, ['te_miru']), '待ってみる');
    assert.equal(formText(matsu, ['te_iku']), '待っていく');
    assert.equal(formText(matsu, ['te_kuru']), '待ってくる');
    assert.equal(formText(matsu, ['te_hoshii']), '待ってほしい');
    assert.equal(formText(matsu, ['te_ageru']), '待ってあげる');
    assert.equal(formText(matsu, ['te_morau']), '待ってもらう');
    assert.equal(formText(matsu, ['te_kureru']), '待ってくれる');
    assert.equal(formText(matsu, ['tai']), '待ちたい');
    assert.equal(formText(matsu, ['tagaru']), '待ちたがる');
    assert.equal(formText(taberu, ['sugiru']), '食べすぎる');
    assert.equal(formText(taberu, ['yasui']), '食べやすい');
    assert.equal(formText(taberu, ['nikui']), '食べにくい');
    assert.equal(formText(taberu, ['nagara']), '食べながら');
    assert.equal(formText(matsu, ['sou']), '待ちそう');
    assert.equal(formText(matsu, ['hajimeru']), '待ち始める');
    assert.equal(formText(matsu, ['tsuzukeru']), '待ち続ける');
    assert.equal(formText(matsu, ['nakereba_naranai']), '待たなければならない');
    assert.equal(formText(matsu, ['hazu']), '待つはずだ');
    assert.equal(formText(matsu, ['kamoshirenai']), '待つかもしれない');
    assert.equal(formText(matsu, ['rashii']), '待つらしい');
    assert.equal(formText(matsu, ['keigo_sonkei']), 'お待ちになる');
    assert.equal(formText(matsu, ['keigo_kenjou']), 'お待ちする');
    assert.equal(formText(taberu, ['keigo_sonkei']), '召し上がる');
    assert.equal(formText(taberu, ['keigo_kenjou']), 'いただく');
    assert.equal(formText(getVerb('見る'), ['keigo_sonkei']), 'ご覧になる');
    assert.equal(formText(getVerb('寝る'), ['keigo_sonkei']), '寝られる');
    assert.equal(formText(getVerb('勉強する'), ['keigo_sonkei']), 'ご勉強になる');
    assert.equal(formText(getVerb('勉強する'), ['keigo_kenjou']), 'ご勉強する');
    assert.equal(formText(matsu, ['nai', 'sou']), '待たなさそう');
  });

  it('produces exact 4-layer stack 待たせたくなくて with morpheme breakdown', () => {
    const matsu = getVerb('待つ');
    const form = applyRuleChain(matsu, ['causative', 'tai', 'nai', 'te']);
    assert.ok(form);
    assert.equal(form.kanji, '待たせたくなくて');
    assert.equal(form.reading, 'またせたくなくて');
    assert.equal(form.layers, 4);
    assert.deepEqual(
      form.breakdown.map((p) => p.kanji),
      ['待た', 'せ', 'たく', 'なく', 'て'],
    );
    assert.ok(form.meaning.includes('tidak ingin membuat menunggu'));
  });

  it('propagates irregulars across auxiliary chains (ていく->いった, てくる->こない, てくれる->くれ)', () => {
    const matsu = getVerb('待つ');
    const taberu = getVerb('食べる');
    assert.equal(formText(matsu, ['te_iku', 'ta']), '待っていった');
    assert.equal(formText(taberu, ['te_kuru', 'nai']), '食べてこない');
    assert.equal(formText(taberu, ['te_kureru', 'imperative']), '食べてくれ');
    assert.equal(
      formText(getVerb('勉強する'), ['causative', 'te_hoshii', 'nai', 'ta']),
      '勉強させてほしくなかった',
    );
  });

  it('rejects ungrammatical stacks and >4 layers', () => {
    const matsu = getVerb('待つ');
    const neru = getVerb('寝る');

    assert.equal(applyRuleChain(matsu, ['nai', 'nai']), null);
    assert.equal(applyRuleChain(matsu, ['te', 'causative']), null);
    assert.equal(applyRuleChain(matsu, ['tai', 'passive']), null);
    assert.equal(applyRuleChain(matsu, ['potential', 'imperative']), null);
    assert.equal(applyRuleChain(neru, ['te_aru']), null); // intransitive
    assert.equal(
      applyRuleChain(matsu, ['causative', 'tai', 'nai', 'sou', 'ta']),
      null, // 5 layers > max 4
    );

    const nextAfterFour = getAvailableNextRules(matsu, ['causative', 'tai', 'nai', 'ta']);
    assert.equal(nextAfterFour.length, 0);
  });
});

describe('Dataset Integrity & Helpers', () => {
  it('contains N5-N1 verbs (>= 160) with complete invariants', () => {
    assert.ok(BUILT_IN_VERBS.length >= 160, `Expected >= 160 verbs, got ${BUILT_IN_VERBS.length}`);

    const levels = new Set(BUILT_IN_VERBS.map((v) => v.level));
    for (const lvl of ['N5', 'N4', 'N3', 'N2', 'N1'] as const) {
      assert.ok(levels.has(lvl), `Expected level ${lvl} in BUILT_IN_VERBS`);
    }

    assert.equal(formText(getVerb('請う'), ['te']), '請うて');
    assert.equal(formText(getVerb('請う'), ['ta']), '請うた');
    assert.equal(formText(getVerb('遮る'), ['nai']), '遮らない');
    assert.equal(formText(getVerb('遮る'), ['te']), '遮って');
    assert.equal(formText(getVerb('把握する'), ['potential']), '把握できる');
    assert.equal(formText(getVerb('把握する'), ['zu']), '把握せず');

    const ids = new Set<string>();
    for (const verb of BUILT_IN_VERBS) {
      assert.ok(!ids.has(verb.id), `Duplicate verb id: ${verb.id}`);
      ids.add(verb.id);

      const forms = generateVerbForms(verb);
      assert.ok(forms.length >= 20, `Verb ${verb.kanji} generated too few forms: ${forms.length}`);

      for (const f of forms) {
        assert.ok(f.layers <= 4, `Exceeded max 4 layers on ${f.key}`);
        assert.ok(f.meaning.trim().length > 0, `Empty meaning on ${f.key}`);
        assert.equal(
          f.breakdown.map((p) => p.kanji).join(''),
          f.kanji,
          `Breakdown kanji mismatch on ${f.key}`,
        );
        assert.equal(
          f.breakdown.map((p) => p.reading).join(''),
          f.reading,
          `Breakdown reading mismatch on ${f.key}`,
        );
      }
    }
  });

  it('aligns kanji and furigana tokens accurately', () => {
    assert.deepEqual(buildRubyTokens('待たせたくなくて', 'またせたくなくて'), [
      { text: '待', reading: 'ま' },
      { text: 'たせたくなくて' },
    ]);
    assert.deepEqual(buildRubyTokens('持って来ない', 'もってこない'), [
      { text: '持', reading: 'も' },
      { text: 'って' },
      { text: '来', reading: 'こ' },
      { text: 'ない' },
    ]);
    assert.deepEqual(buildRubyTokens('いらっしゃる', 'いらっしゃる'), [
      { text: 'いらっしゃる' },
    ]);
  });

  it('detects custom verb group & exception hints accurately', () => {
    assert.equal(detectVerbHints('行く', 'いく').irregular, 'iku');
    assert.equal(detectVerbHints('食べる', 'たべる').group, 'ichidan');
    assert.equal(detectVerbHints('予約する', 'よやくする').group, 'suru');
    assert.equal(detectVerbHints('来る', 'くる').group, 'kuru');
  });

  it('explains step-by-step stacked forms and verifies all Bunpou links exist in index.json', () => {
    const indexRaw = fs.readFileSync('public/data/index.json', 'utf8');
    const indexJson = JSON.parse(indexRaw) as { items: Array<{ id: string }> };
    const validIds = new Set(indexJson.items.map((item) => item.id));

    for (const [ruleId, ids] of Object.entries(RULE_BUNPOU_IDS)) {
      for (const id of ids ?? []) {
        assert.ok(validIds.has(id), `RULE_BUNPOU_IDS.${ruleId} points to missing id: ${id}`);
      }
    }

    const matsu = getVerb('待つ');
    const stacked = applyRuleChain(matsu, ['causative', 'tai', 'nai', 'te']);
    assert.ok(stacked);
    const steps = explainConjugationSteps(matsu, stacked);
    assert.equal(steps.length, 4);
    assert.equal(steps[0].fromKanji, '待つ');
    assert.equal(steps[0].toKanji, '待たせる');
    assert.equal(steps[1].toKanji, '待たせたい');
    assert.equal(steps[2].toKanji, '待たせたくない');
    assert.equal(steps[3].toKanji, '待たせたくなくて');
    assert.ok(steps[0].bunpouIds.includes('n4-074'));

    const ikuTe = applyRuleChain(getVerb('行く'), ['te']);
    assert.ok(ikuTe);
    const ikuSteps = explainConjugationSteps(getVerb('行く'), ikuTe);
    assert.ok(ikuSteps[0].formula.includes('Pengecualian 行く'));

    const aruNai = applyRuleChain(getVerb('ある'), ['nai']);
    assert.ok(aruNai);
    const aruSteps = explainConjugationSteps(getVerb('ある'), aruNai);
    assert.ok(aruSteps[0].formula.includes('Pengecualian ある'));

    const hanasuCp = applyRuleChain(getVerb('話す'), ['causative_passive']);
    assert.ok(hanasuCp);
    const hanasuSteps = explainConjugationSteps(getVerb('話す'), hanasuCp);
    assert.ok(hanasuSteps[0].formula.includes('せられる'));

    const baseInfo = explainBaseVerb(getVerb('帰る'));
    assert.ok(baseInfo.exceptionNote?.includes('Godan mirip Ichidan'));
    assert.ok(baseInfo.stems.length >= 5);
  });
});
