// Scrap Arena story data (no game code). Load with <script src="story/story.js"></script> before the game script.
// Shape: window.STORY = { portraits: {id: path}, ko: LANG, en: LANG }
// LANG = {
//   names:   {portraitId: display name},
//   intro:   [{who: portraitId, text: [line, line]}]  x3 cuts, show before round 1,
//   rounds:  [ x8, index = LADDER index (0..7)
//     {champ: portraitId, before: [{who, text}] (2-3 lines, before the fight),
//      win: {who, text} (champion line after the player wins),
//      lose: [{who, text}, {who, text}] (Fin line after the player loses; rotate by retry count)} ],
//   parts:   {partId: one-line backstory}  (ids match index.html NAMES: legs_* body_* w_* boss_*),
//   ending:  [{who, text: [line, line]}]  x3 cuts, after round 8 is won,
//   endless: one line shown when endless rounds start (LADDER index >= 8)
// }
// Line limits: ko <= 28 chars, en <= 50 chars (fits two lines in phone portrait).
window.STORY = {
  portraits: {
    fin: 'story/portraits/fin.png', fin_happy: 'story/portraits/fin_happy.png', fin_worry: 'story/portraits/fin_worry.png',
    sparky: 'story/portraits/sparky.png', pickle: 'story/portraits/pickle.png', grill: 'story/portraits/grill.png',
    mole: 'story/portraits/mole.png', tofu: 'story/portraits/tofu.png', jackpot: 'story/portraits/jackpot.png',
    twins: 'story/portraits/twins.png', grind: 'story/portraits/grind.png', grind_cry: 'story/portraits/grind_cry.png'
  },
  ko: {
    names: {
      fin: '핀', fin_happy: '핀', fin_worry: '핀', sparky: '스파키', pickle: '피클', grill: '그릴 이모', mole: '두더지 영감',
      tofu: '두부와 콩', jackpot: '잭팟', twins: '미미와 모모', grind: '그라인드 사장', grind_cry: '그라인드 사장'
    },
    intro: [
      { who: 'fin_worry', text: ['정비소 문에 그라인드 사 딱지가?', '할아버지, 이거 진짜예요?'] },
      { who: 'grind', text: ['이 땅은 이제 내 공장 자리란다.', '억울하면 지하 리그에서 이기든가!'] },
      { who: 'fin_happy', text: ['좋아요. 볼트, 일어나!', '고철 로봇 맛 좀 보여 주자.'] }
    ],
    rounds: [
      { champ: 'sparky',
        before: [{ who: 'sparky', text: '비켜비켜! 내 바퀴는 브레이크가 없어!' }, { who: 'fin', text: '그럼 멈출 땐 어떻게 해?' }, { who: 'sparky', text: '...벽에 박지!' }],
        win: { who: 'sparky', text: '나보다 빠른 꼬마라니! 바퀴 가져가!' },
        lose: [{ who: 'fin_worry', text: '볼트, 괜찮아? 나사가 빠졌네.' }, { who: 'fin_worry', text: '브레이크 없는 애한테 지다니...' }] },
      { champ: 'pickle',
        before: [{ who: 'pickle', text: '......' }, { who: 'fin', text: '저기, 인사 정도는...' }, { who: 'pickle', text: '...조준 중이라 바빠.' }],
        win: { who: 'pickle', text: '...엄마한텐 비밀로 해 줘.' },
        lose: [{ who: 'fin_worry', text: '어디서 쏘는지도 못 봤어.' }, { who: 'fin_worry', text: '구석에서 안 나오잖아, 쟤!' }] },
      { champ: 'grill',
        before: [{ who: 'grill', text: '얘, 배고프지? 소시지 다 익었다!' }, { who: 'fin', text: '그거 화염 방사기 아니에요?' }, { who: 'grill', text: '불은 불이지! 너도 노릇하게!' }],
        win: { who: 'grill', text: '잘 컸네! 다음엔 공짜로 먹고 가.' },
        lose: [{ who: 'fin_worry', text: '볼트한테서 소시지 냄새 나...' }, { who: 'fin_worry', text: '볼트가 노릇하게 구워졌어.' }] },
      { champ: 'mole',
        before: [{ who: 'mole', text: '허허, 그 고글... 네 할아버지 거구나.' }, { who: 'fin', text: '할아버지를 아세요?' }, { who: 'mole', text: '한 판 하면 알려 주마. 발밑 조심!' }],
        win: { who: 'mole', text: '그라인드 그놈, 네 할아버지 첫 제자다.' },
        lose: [{ who: 'fin_worry', text: '발밑에 지뢰가 대체 몇 개야...' }, { who: 'fin_worry', text: '할아버지 친구 맞아요? 너무해!' }] },
      { champ: 'tofu',
        before: [{ who: 'tofu', text: '형! 저 꼬마 납작하게 해! (콩)' }, { who: 'tofu', text: '콩아, 살살 하자. 애잖아. (두부)' }, { who: 'fin', text: '둘이서 오는 거 반칙 아니에요?' }],
        win: { who: 'tofu', text: '콩아 울지 마, 형이 방패 또 만들게.' },
        lose: [{ who: 'fin_worry', text: '형은 막고 동생은 갈고, 뭐야...' }, { who: 'fin_worry', text: '방패 뒤에 톱날이 숨어 있었어.' }] },
      { champ: 'jackpot',
        before: [{ who: 'jackpot', text: '배당 100 대 1. 다들 네가 진대.' }, { who: 'fin', text: '아저씨는 누구한테 걸었어요?' }, { who: 'jackpot', text: '나지. 난 지는 판엔 안 걸어.' }],
        win: { who: 'jackpot', text: '올인했는데... 너한테 걸 걸.' },
        lose: [{ who: 'fin_worry', text: '배당이 200 대 1로 올랐대...' }, { who: 'fin_worry', text: '미사일이 어디까지 따라와!' }] },
      { champ: 'twins',
        before: [{ who: 'twins', text: '우리는 둘이서— (미미)' }, { who: 'twins', text: '—한 문장을 말해! (모모)' }, { who: 'fin', text: '그럼 레이저도 반씩만 쏴 줘요.' }],
        win: { who: 'twins', text: '졌어— —근데 반씩만 아파!' },
        lose: [{ who: 'fin_worry', text: '눈앞이 아직도 분홍색이야...' }, { who: 'fin_worry', text: '누가 미미야? 둘 다 아파!' }] },
      { champ: 'grind',
        before: [{ who: 'grind', text: '할아버지 설계도로 만든 로봇이다.' }, { who: 'fin', text: '볼트 심장도 할아버지 설계예요.' }, { who: 'grind', text: '누가 진짜 제자인지 보자꾸나!' }],
        win: { who: 'grind_cry', text: '내 공장... 아니, 스승님 정비소...' },
        lose: [{ who: 'fin_worry', text: '저 큰 발에 밟히면 납작해져.' }, { who: 'fin_worry', text: '볼트, 딱 한 번만 더 일어나자.' }] }
    ],
    parts: {
      legs_wheels: '스파키가 배달 알바로 산 바퀴. 브레이크 없음.',
      body_light: '스파키 몸통. 빨라지려고 문짝까지 뗐다.',
      w_saw: '스파키 톱날. 원래 피자 커터였대.',
      legs_tracks: '피클의 궤도. 방 밖에 나가 본 적 없다.',
      w_cannon: '피클의 대포. 조준경에 엄마 사진.',
      legs_walker: '그릴 이모 다리. 장 보러 갈 때도 신는다.',
      body_heavy: '그릴 이모 몸통. 기름때가 30년 묵었다.',
      w_flame: '그릴 이모 불. 소시지 굽기 딱 좋은 온도.',
      w_mine: '두더지 영감 지뢰. 할아버지랑 같이 만들었다.',
      body_shield: '두부 방패. 동생 지키려고 만들었다.',
      w_gun: '잭팟 기관포. 판돈 대신 걸었던 물건.',
      w_missile: '잭팟 미사일. 한 번 걸면 끝까지 쫓는다.',
      w_laser: '쌍둥이 레이저. 반쪽씩 만들어 붙였다.',
      boss_legs: '사장 다리. 할아버지 설계도 그대로.',
      boss_body: '사장 몸통. 안쪽에 할아버지 서명이 있다.'
    },
    ending: [
      { who: 'grind_cry', text: ['정비소 열쇠다... 받아라, 꼬마.', '스승님께 미안하다고 전해 다오.'] },
      { who: 'fin_happy', text: ['할아버지 정비소, 다시 엽니다!', '볼트, 우리 해냈어!'] },
      { who: 'fin', text: ['견습생 자리 하나 비었어요, 아저씨.', '기름칠부터 배우셔야 해요.'] }
    ],
    endless: '소문 듣고 전국 고철 로봇이 몰려온다!'
  },
  en: {
    names: {
      fin: 'Fin', fin_happy: 'Fin', fin_worry: 'Fin', sparky: 'Sparky', pickle: 'Pickle', grill: 'Auntie Grill', mole: 'Old Mole',
      tofu: 'Tofu & Bean', jackpot: 'Jackpot', twins: 'Mimi & Momo', grind: 'Mr. Grind', grind_cry: 'Mr. Grind'
    },
    intro: [
      { who: 'fin_worry', text: ['"Property of Grind Co."? On our shop?', 'Grandpa... is this for real?'] },
      { who: 'grind', text: ['This lot is my new factory, kid.', 'Want it back? Win the underground league!'] },
      { who: 'fin_happy', text: ['Deal. Bolt, wake up!', "Let's show 'em what scrap can do."] }
    ],
    rounds: [
      { champ: 'sparky',
        before: [{ who: 'sparky', text: 'Outta my way! My wheels have no brakes!' }, { who: 'fin', text: 'Then how do you stop?' }, { who: 'sparky', text: '...I hit a wall!' }],
        win: { who: 'sparky', text: 'A kid faster than me?! Take the wheels!' },
        lose: [{ who: 'fin_worry', text: 'Bolt, you okay? You lost a few screws.' }, { who: 'fin_worry', text: 'Beaten by someone with no brakes...' }] },
      { champ: 'pickle',
        before: [{ who: 'pickle', text: '......' }, { who: 'fin', text: 'Um, a "hi" would be nice...' }, { who: 'pickle', text: "...Busy. I'm aiming." }],
        win: { who: 'pickle', text: "...Please don't tell my mom." },
        lose: [{ who: 'fin_worry', text: "I didn't even see where that came from." }, { who: 'fin_worry', text: 'He never leaves that corner!' }] },
      { champ: 'grill',
        before: [{ who: 'grill', text: 'Hungry, sweetie? Sausages are ready!' }, { who: 'fin', text: 'Is that a flamethrower?' }, { who: 'grill', text: "Fire's fire! You'll come out golden!" }],
        win: { who: 'grill', text: "Look at you! Next meal's on the house." },
        lose: [{ who: 'fin_worry', text: 'Bolt smells like sausage now...' }, { who: 'fin_worry', text: 'Bolt is... golden brown.' }] },
      { champ: 'mole',
        before: [{ who: 'mole', text: "Heh. Those goggles... your grandpa's." }, { who: 'fin', text: 'You knew my grandpa?' }, { who: 'mole', text: 'Beat me and I talk. Mind your step.' }],
        win: { who: 'mole', text: "Grind was your grandpa's first apprentice." },
        lose: [{ who: 'fin_worry', text: 'How many mines are down there?!' }, { who: 'fin_worry', text: "You're Grandpa's friend? Rude!" }] },
      { champ: 'tofu',
        before: [{ who: 'tofu', text: 'Bro! Squash that kid! (Bean)' }, { who: 'tofu', text: "Easy, Bean. He's little. (Tofu)" }, { who: 'fin', text: "Two on one? That's not fair!" }],
        win: { who: 'tofu', text: "Don't cry, Bean. I'll build a new shield." },
        lose: [{ who: 'fin_worry', text: 'One blocks, one grinds. Rude teamwork.' }, { who: 'fin_worry', text: 'There was a saw behind that shield.' }] },
      { champ: 'jackpot',
        before: [{ who: 'jackpot', text: "Odds are 100 to 1. Everyone says you lose." }, { who: 'fin', text: 'Who did you bet on?' }, { who: 'jackpot', text: "Me, kid. I never bet on a loser." }],
        win: { who: 'jackpot', text: 'Went all in... should have bet on you.' },
        lose: [{ who: 'fin_worry', text: 'The odds just went to 200 to 1...' }, { who: 'fin_worry', text: 'Do those missiles ever give up?!' }] },
      { champ: 'twins',
        before: [{ who: 'twins', text: 'We always finish— (Mimi)' }, { who: 'twins', text: "—each other's sentences! (Momo)" }, { who: 'fin', text: 'So half a laser each, right?' }],
        win: { who: 'twins', text: 'We lost— —but it only hurts half!' },
        lose: [{ who: 'fin_worry', text: 'Everything is still pink...' }, { who: 'fin_worry', text: 'Which one is Mimi? Both hurt!' }] },
      { champ: 'grind',
        before: [{ who: 'grind', text: "Built from your grandpa's own blueprints." }, { who: 'fin', text: "So is Bolt's heart." }, { who: 'grind', text: "Then let's see who the real apprentice is!" }],
        win: { who: 'grind_cry', text: "My factory... no. The master's shop..." },
        lose: [{ who: 'fin_worry', text: "One step from that foot and we're pancakes." }, { who: 'fin_worry', text: 'Bolt, get up. Just one more time.' }] }
    ],
    parts: {
      legs_wheels: "Sparky's wheels. Bought with tips. No brakes.",
      body_light: "Sparky's body. She pulled the doors off for speed.",
      w_saw: "Sparky's saw. Used to be a pizza cutter.",
      legs_tracks: "Pickle's tracks. Never once left his room.",
      w_cannon: "Pickle's cannon. Mom's photo taped to the scope.",
      legs_walker: "Auntie Grill's legs. She wears them to the market.",
      body_heavy: "Auntie Grill's body. Thirty years of grease.",
      w_flame: "Auntie Grill's fire. Perfect for sausages.",
      w_mine: "Old Mole's mines. He made them with Grandpa.",
      body_shield: "Tofu's shield. Built to keep little Bean safe.",
      w_gun: "Jackpot's autocannon. Lost in a bet, now yours.",
      w_missile: "Jackpot's missiles. Once they lock on, they stay.",
      w_laser: "The twins' laser. Each built one half.",
      boss_legs: "Mr. Grind's legs. Grandpa's design, exactly.",
      boss_body: "Mr. Grind's body. Grandpa's name is inside."
    },
    ending: [
      { who: 'grind_cry', text: ["Here's the shop key... take it, kid.", 'Tell your grandpa I said sorry.'] },
      { who: 'fin_happy', text: ["Grandpa's shop is open again!", 'Bolt, we did it!'] },
      { who: 'fin', text: ['We need an apprentice, mister.', 'You start with the oil cans.'] }
    ],
    endless: "Word's out. Scrap bots everywhere want a shot!"
  }
}
