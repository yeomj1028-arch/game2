// 게임 데이터: 캐릭터 / 무기 / 진화 / 패시브 / 적 / 웨이브
// 단위: 월드 픽셀(타일 16px), 속도 px/s

export const CHARACTERS = [
  { id: 'knight', name: '기사', sprite: 'knight_m', weapon: 'slash', desc: '강철 갑옷의 검사. 눈앞의 적을 크게 베어낸다.',
    perk: '최대 체력 +30 · 방어 +1', stats: { maxHp: 130, armor: 1 } },
  { id: 'elf', name: '엘프 궁수', sprite: 'elf_f', weapon: 'bow', desc: '숲의 명사수. 적을 꿰뚫는 화살을 쏜다.',
    perk: '이동 속도 +15%', stats: { speed: 1.15 } },
  { id: 'wizard', name: '마법사', sprite: 'wizzard_m', weapon: 'missile', desc: '비전 마법의 대가. 추적하는 마력탄을 쏜다.',
    perk: '쿨다운 -10%', stats: { cdMul: .9 } },
  { id: 'lizard', name: '도마뱀 전사', sprite: 'lizard_f', weapon: 'axe', desc: '사막의 광전사. 도끼를 높이 던져 휩쓴다.',
    perk: '공격력 +15%', stats: { dmgMul: 1.15 } },
  { id: 'dwarf', name: '드워프', sprite: 'dwarf_m', weapon: 'hammer', desc: '대장장이 전사. 땅을 내리쳐 적을 날려버린다.',
    perk: '획득 범위 +30% · 넉백 +50%', stats: { pickup: 1.3, knock: 1.5, maxHp: 110 } },
  { id: 'angel', name: '천사', sprite: 'angel', weapon: 'holy', desc: '하늘에서 내려온 수호자. 성수로 땅을 정화한다.',
    perk: '초당 체력 0.6 재생', stats: { regen: .6 }, unlock: { best: 300, text: '5분 생존 시 해금' } },
];

export const WEAPONS = {
  slash:   { name: '기사의 검', icon: 'weapon_knight_sword', desc: '바라보는 방향을 크게 베어낸다', up: '범위·피해 증가 (Lv4부터 양방향)' },
  bow:     { name: '장궁', icon: 'weapon_bow', desc: '가장 가까운 적을 꿰뚫는 화살', up: '화살 수·관통·피해 증가' },
  missile: { name: '마력탄', icon: 'weapon_red_magic_staff', desc: '적을 끝까지 추적하는 마력탄', up: '탄 수·피해 증가' },
  axe:     { name: '투척 도끼', icon: 'weapon_throwing_axe', desc: '높이 던져 포물선으로 휩쓴다', up: '도끼 수·피해 증가' },
  hammer:  { name: '대지 망치', icon: 'weapon_big_hammer', desc: '땅을 내리쳐 충격파로 밀어낸다', up: '범위·피해 증가' },
  orbit:   { name: '수호 검', icon: 'weapon_golden_sword', desc: '황금 검이 주위를 돈다', up: '검 수·피해 증가' },
  knife:   { name: '투척 단검', icon: 'weapon_knife', desc: '이동 방향으로 단검을 연사한다', up: '단검 수·연사 증가' },
  thunder: { name: '천둥', icon: '@bolt', desc: '화면 안의 적에게 낙뢰를 떨어뜨린다', up: '낙뢰 수·피해 증가' },
  bomb:    { name: '폭탄', icon: 'bomb_f0', desc: '적 무리에 폭탄을 던져 폭발시킨다', up: '폭발 범위·피해 증가' },
  holy:    { name: '성수', icon: 'flask_blue', desc: '깨진 자리에 성스러운 불길이 남는다', up: '지속 시간·범위 증가' },
  aura:    { name: '성역의 문양', icon: '@aura', desc: '발밑의 마법진이 주변 적을 태운다', up: '범위·피해 증가' },
  saw:     { name: '톱날 부메랑', icon: 'weapon_saw_sword', desc: '회전하며 날아갔다 돌아온다', up: '개수·피해 증가' },
};
export const WEAPON_MAX = 8;

// 진화: 무기 최대 레벨 + 필요 패시브 보유 → 보물상자에서 진화
export const EVOS = {
  slash:   { need: 'might', name: '성기사의 대검', icon: 'weapon_lavish_sword', desc: '사방을 베어내는 거대한 검격' },
  missile: { need: 'haste', name: '비전 폭풍', icon: 'weapon_green_magic_staff', desc: '쉴 새 없이 쏟아지는 추적 마력탄' },
  knife:   { need: 'speed', name: '천 개의 칼날', icon: 'weapon_katana', desc: '멈추지 않는 칼날의 폭풍' },
  orbit:   { need: 'armor', name: '성역의 검진', icon: 'weapon_duel_sword', desc: '거대한 검진이 빠르게 회전한다' },
  bow:     { need: 'luck', name: '폭풍의 활', icon: 'weapon_bow_2', desc: '부채꼴로 쏟아지는 무한 관통 화살' },
};

export const PASSIVES = {
  might:  { name: '힘의 물약', icon: 'flask_big_red', desc: '피해량 +12%', apply: p => p.dmgMul += .12 },
  haste:  { name: '시간의 물약', icon: 'flask_big_yellow', desc: '쿨다운 -8%', apply: p => p.cdMul *= .92 },
  magnet: { name: '끌림의 물약', icon: 'flask_big_blue', desc: '획득 범위 +30%', apply: p => p.pickup *= 1.3 },
  regen:  { name: '생명의 물약', icon: 'flask_big_green', desc: '초당 체력 0.4 재생', apply: p => p.regen += .4 },
  vigor:  { name: '용의 심장', icon: 'ui_heart_full', desc: '최대 체력 +20, 즉시 회복', apply: p => { p.maxHp += 20; p.hp = Math.min(p.maxHp, p.hp + 20); } },
  armor:  { name: '강철 방패', icon: '@shield', desc: '받는 피해 -1', apply: p => p.armor += 1 },
  speed:  { name: '바람의 장화', icon: '@boot', desc: '이동 속도 +8%', apply: p => p.speed *= 1.08 },
  luck:   { name: '행운의 클로버', icon: '@clover', desc: '치명타 확률·상자 보상 증가', apply: p => p.luck += .1 },
  area:   { name: '확장의 룬', icon: '@rune', desc: '공격 범위 +10%', apply: p => p.area *= 1.1 },
};
export const PASSIVE_MAX = 5, SLOT_MAX = 6;

// still: 달리기 애니메이션 없는 몬스터 / ranged: 원거리 공격
export const ENEMIES = {
  tiny_zombie: { name: '꼬마 좀비', hp: 6, spd: 28, r: 5, dmg: 5, xp: 1 },
  goblin:      { name: '고블린', hp: 9, spd: 33, r: 5, dmg: 6, xp: 1 },
  imp:         { name: '임프', hp: 7, spd: 46, r: 5, dmg: 5, xp: 1 },
  skelet:      { name: '스켈레톤', hp: 15, spd: 30, r: 5, dmg: 8, xp: 2 },
  muddy:       { name: '진흙 괴물', hp: 32, spd: 17, r: 6, dmg: 10, xp: 3, still: true },
  swampy:      { name: '늪 괴물', hp: 24, spd: 22, r: 6, dmg: 9, xp: 2, still: true },
  masked_orc:  { name: '가면 오크', hp: 34, spd: 30, r: 6, dmg: 12, xp: 3 },
  orc_warrior: { name: '오크 전사', hp: 44, spd: 27, r: 6, dmg: 14, xp: 3 },
  necromancer: { name: '강령술사', hp: 26, spd: 22, r: 6, dmg: 8, xp: 4, still: true, ranged: { cd: 2.8, spd: 60, dmg: 9, range: 95, col: '#c08bff' } },
  orc_shaman:  { name: '오크 주술사', hp: 30, spd: 24, r: 6, dmg: 9, xp: 4, ranged: { cd: 2.3, spd: 65, dmg: 11, range: 85, col: '#7dff9b' } },
  chort:       { name: '초르트', hp: 28, spd: 50, r: 6, dmg: 12, xp: 4 },
  wogol:       { name: '워골', hp: 48, spd: 34, r: 6, dmg: 14, xp: 4 },
  ice_zombie:  { name: '얼음 좀비', hp: 55, spd: 30, r: 6, dmg: 15, xp: 5, still: true },
  big_zombie:  { name: '거대 좀비', hp: 650, spd: 24, r: 11, dmg: 22, xp: 30, big: true },
  ogre:        { name: '오우거', hp: 1200, spd: 26, r: 11, dmg: 28, xp: 50, big: true },
  big_demon:   { name: '대악마', hp: 2400, spd: 28, r: 12, dmg: 35, xp: 100, big: true },
};

export const WAVES = [
  { t: 0,   pool: ['tiny_zombie', 'goblin'] },
  { t: 60,  pool: ['tiny_zombie', 'goblin', 'imp', 'skelet'] },
  { t: 120, pool: ['imp', 'skelet', 'muddy', 'swampy', 'goblin'] },
  { t: 210, pool: ['skelet', 'swampy', 'masked_orc', 'orc_warrior', 'necromancer'] },
  { t: 330, pool: ['masked_orc', 'orc_warrior', 'chort', 'orc_shaman', 'necromancer', 'wogol'] },
  { t: 450, pool: ['chort', 'wogol', 'orc_shaman', 'ice_zombie', 'orc_warrior', 'necromancer'] },
];
export const BOSSES = [{ t: 180, id: 'big_zombie' }, { t: 360, id: 'ogre' }, { t: 540, id: 'big_demon' }];
export const SWARMS = [150, 300, 480, 660, 840];
