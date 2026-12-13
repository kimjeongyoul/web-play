// 마지막 화장 / Last Makeup: the first body, Oh Sun-ja. Every spoken and narrated line, Korean and English side by side.
// A line: { s: speaker, ko, en, inner: inner voice, bg, face, eyes, paper, tag, sfx, shake, cut,
//           if: zone opened, ifnot: zone not opened, see: zone the family can see }
window.STORY = {
  names: {
    yun: { ko: '윤서', en: 'Yunseo' },
    kang: { ko: '강 실장', en: 'Manager Kang' },
    sun: { ko: '오순자', en: 'Oh Sun-ja' },
    hoon: { ko: '정훈', en: 'Jeong-hoon' },
    kyung: { ko: '미경', en: 'Mi-kyung' },
    eun: { ko: '하은', en: 'Ha-eun' },
    man: { ko: '???', en: '???' },
  },

  paper: {
    cert: {
      ko: '사 망 진 단 서\n\n성      명   오순자 (여, 76세)\n사망 일시   12월 10일 03시 경\n직접 사인   머리 손상\n원      인   계단에서 넘어짐',
      en: 'CERTIFICATE OF DEATH\n\nName             Oh Sun-ja (F, 76)\nTime of death    Dec 10, approx. 3 a.m.\nImmediate cause  Head injury\nDue to           Fall down the stairs',
    },
  },

  intro: [
    { bg: 'black', sfx: 'phone', ko: '새벽 1시 2분. 휴대폰이 운다.', en: '1:02 a.m. My phone is buzzing.' },
    { s: 'kang', ko: '윤서 씨. 지하로 내려와요. 지금.', en: 'Yunseo. Come down to the basement. Now.' },
    { s: 'kang', ko: '한서경 씨가 맡던 분들, 셋 다 내려왔어요. 그런데… 화장이 벌써 돼 있어.', en: 'The three Han Seo-kyung was handling just came down. All three. And... they\'re already made up.' },
    { bg: 'yunseo', inner: 1, ko: '탈의실 거울 속 얼굴이 낯설었다. 첫 야간 근무. 왼손 약지에 반창고. 언제 베였는지 기억이 안 난다.', en: 'The face in the locker-room mirror looked like a stranger\'s. First night shift. A bandage on my left ring finger. I can\'t remember cutting it.' },
    { bg: 'corridor', inner: 1, ko: '한 선배가 안 나온 지 일주일. 사물함엔 고무장갑 한 켤레만 남아 있었다.', en: 'Han hasn\'t come in for a week. All that was left in her locker was a pair of rubber gloves.' },
    { s: 'kang', ko: '누가 했는지 아무도 몰라요. 했다는 사람이 없어.', en: 'Nobody knows who did it. Nobody says they did.' },
    { s: 'kang', ko: '첫째 분은 유족이 새벽 4시에 와요. 그때 입관해요.', en: 'The first one\'s family comes at four. That\'s the encoffining: we wash her, dress her and lay her in the coffin while they watch.' },
    { s: 'kang', ko: '화장은 다 지우고 새로 해요. 규정대로.', en: 'Wipe the makeup off and do it again. By the book.' },
    { bg: 'room', ko: '염습실. 새벽 1시 40분. 촛불 두 개, 흰 국화.', en: 'The preparation room. 1:40 a.m. Two candles. White chrysanthemums.' },
    { paper: 'cert', s: 'yun', ko: '오순자. 일흔여섯. 사인은… 계단에서 넘어짐.', en: 'Oh Sun-ja. Seventy-six. Cause of death... a fall down the stairs.' },
    { inner: 1, ko: '고무장갑을 꼈다. 알코올 솜, 마른 천, 분첩.', en: 'I pulled on the rubber gloves. Alcohol swabs, a dry cloth, a powder puff.' },
    { face: 1, inner: 1, ko: '고왔다. 분도, 입술도, 볼도. 선배 솜씨 같았다.', en: 'She was lovely. The powder, the lips, the blush. It looked like Han\'s work.' },
    { inner: 1, ko: '너무 고와서, 계단을 굴러떨어진 얼굴 같지가 않았다.', en: 'Too lovely. It didn\'t look like a face that had tumbled down a flight of stairs.' },
    { inner: 1, ko: '손톱 밑이 검었다. 흙인지, 피인지.', en: 'Something dark under her fingernails. Dirt, or blood.' },
    { inner: 1, ko: '국화 향 사이로 희미하게 고무 냄새가 났다. 내 장갑 냄새겠지.', en: 'Under the chrysanthemums, a faint smell of rubber. My gloves, probably.' },
    { inner: 1, ko: '한쪽 볼만 분이 유난히 두꺼웠다. 무언가를 덮은 것처럼.', en: 'The powder was thicker on one cheek. As if it were covering something.' },
    { s: 'kang', sfx: 'phone', ko: '4시까지예요. 꼼꼼히 하면 한 군데 40분. 알아서 해요.', en: 'You have until four. Done properly, each spot takes forty minutes. Your call.' },
    { s: 'yun', ko: '할머니, 실례할게요.', en: 'Excuse me, ma\'am.' },
  ],

  // Yunseo's thoughts while wiping (stay on screen, no tap needed)
  hint: {
    spread: { ko: '분 밑으로 뭔가 번져 올라온다.', en: 'Something is seeping up through the powder.' },
    scare1: { ko: '……방금, 눈이.', en: '...Her eyes. Just now.' },
    scare2: { ko: '다시 보니 감겨 있었다.', en: 'When I looked again, they were closed.' },
    where: { ko: '다 닦을 시간은 없다. 어디를 닦을까.', en: 'There isn\'t time to wipe it all. Where next?' },
    notime: { ko: '시간이 없다.', en: 'No time left.' },
    cover: { ko: '분첩으로 덮은 자리는 유족이 못 본다.', en: 'What I cover with the puff, the family won\'t see.' },
  },

  zones: {
    cheek: {
      found: { ko: '멍이다. 누렇게 삭은 옛 멍 위에, 새 멍.', en: 'A bruise. A fresh one, on top of an old one gone yellow.' },
      tag: { ko: '사흘 전 밤', en: 'Three nights before' },
      mem: [
        { bg: 'mem_cheek', s: 'hoon', ko: '엄마, 도장 한 번만 찍어 줘. 가게 넘어가면 우리 다 길바닥이야.', en: 'Mom, just stamp it. Once. If the shop goes under, we\'re all on the street.' },
        { s: 'sun', ko: '이 집은 안 된다.', en: 'Not this house.' },
        { s: 'sun', inner: 1, ko: '이 집은 내가 마흔 해를 맞아 가며 지킨 집이다. 네 아버지 손에.', en: 'I kept this house for forty years by taking the blows. Your father\'s.' },
        { s: 'hoon', ko: '또 그 소리. 아버지 가신 지가 언젠데!', en: 'That again! Dad\'s been gone for years!' },
        { sfx: 'slap', shake: 1, ko: '손바닥이 날아왔다.', en: 'His palm came down.' },
        { s: 'sun', inner: 1, ko: '아프지 않았다. 늘 맞던 자리였으니까.', en: 'It didn\'t hurt. It was the same old spot.' },
        { s: 'sun', inner: 1, ko: '정훈이는 제 손을 내려다보다가 울었다. 제 아버지가 그랬듯이.', en: 'Jeong-hoon stared at his own hand and cried. Just like his father used to.' },
        { s: 'sun', ko: '분 좀 가져와라. 하은이 보기 전에.', en: 'Fetch me some powder. Before Ha-eun sees.' },
      ],
      after: [
        { inner: 1, ko: '처음 덮은 사람은 할머니 자신이었구나.', en: 'So the first one to cover it up was her.' },
        { inner: 1, ko: '선배도 이 멍을 봤을까. 보고서, 덮었을까.', en: 'Did Han see this too? See it, and cover it?' },
      ],
    },
    eye: {
      found: { ko: '눈 밑에 손톱자국. 세 줄.', en: 'Nail marks under her eye. Three lines.' },
      tag: { ko: '이틀 전', en: 'Two days before' },
      mem: [
        { bg: 'mem_eye', s: 'sun', inner: 1, ko: '며느리가 장롱을 뒤졌다. 집문서를 찾는 거다.', en: 'My daughter-in-law was going through the wardrobe. Looking for the deed.' },
        { s: 'kyung', ko: '어머님, 그거 저 주세요. 제발요.', en: 'Mother, give it to me. Please.' },
        { s: 'sun', ko: '놔라.', en: 'Let go.' },
        { sfx: 'scratch', shake: 1, s: 'sun', inner: 1, ko: '봉투를 놓지 않았다. 미경이 손톱이 눈 밑을 긁고 지나갔다.', en: 'I didn\'t let go. Mi-kyung\'s nails raked down under my eye.' },
        { s: 'kyung', ko: '어머, 어머님… 죄송해요. 죄송해요.', en: 'Oh— Mother... I\'m sorry. I\'m so sorry.' },
        { s: 'kyung', ko: '그이가 어젯밤에 그랬어요. 어머님만 없으면 다 된다고.', en: 'Last night he said it. If you were gone, everything would be fine.' },
        { s: 'kyung', ko: '농담인 거 알아요. 아는데… 눈이 웃질 않았어요.', en: 'I know it was a joke. I know. But his eyes weren\'t laughing.' },
        { s: 'sun', inner: 1, ko: '그날 밤, 나는 봉투를 하은이 책가방 안주머니에 넣었다.', en: 'That night I slipped the envelope into the inside pocket of Ha-eun\'s school bag.' },
      ],
      after: [
        { inner: 1, ko: '손톱자국 셋. 볼의 멍과는 다른 손이다.', en: 'Three nail marks. Not the hand that left the bruise.' },
        { inner: 1, ko: '이 얼굴 위로 몇 개의 손이 지나간 걸까.', en: 'How many hands have passed over this face?' },
      ],
    },
    forehead: {
      found: { ko: '머리선을 따라… 실이다. 검은 실.', en: 'Along the hairline... thread. Black thread.' },
      tag: { ko: '마지막 밤, 새벽 3시', en: 'The last night, 3 a.m.' },
      mem: [
        { bg: 'mem_forehead', s: 'sun', inner: 1, ko: '부엌에서 소리가 났다. 책가방 지퍼 여는 소리.', en: 'A sound from the kitchen. The zip of a school bag.' },
        { s: 'sun', inner: 1, ko: '계단 불을 켜려는데, 위에서 누가 먼저 껐다.', en: 'I reached for the stair light. Someone upstairs switched it off first.' },
        { s: 'sun', ko: '정훈이냐?', en: 'Jeong-hoon? Is that you?' },
        { sfx: 'thud', shake: 1, ko: '대답 대신, 등을 미는 손.', en: 'No answer. Just a hand, pushing my back.' },
        { s: 'sun', inner: 1, ko: '계단은 열네 칸. 세다가 놓쳤다.', en: 'Fourteen steps. I lost count.' },
        { s: 'sun', inner: 1, ko: '이마가 갈라졌는데, 나는 아직 살아 있었다. 그게 누군가에겐 문제였다.', en: 'My forehead split open, and I was still alive. For someone, that was a problem.' },
      ],
      after: [
        { inner: 1, ko: '바늘땀. 서툴게 꿰맸다. 병원 솜씨가 아니다.', en: 'Stitches. Crude ones. Not a hospital\'s work.' },
        { inner: 1, ko: '선배 솜씨도 아니다. 선배는 이렇게 꿰매지 않는다.', en: 'Not Han\'s either. Han never stitched like this.' },
        { inner: 1, ko: '그럼 누가, 죽은 사람 이마를 꿰매고 그 위에 분을 발랐을까.', en: 'Then who sewed up a dead woman\'s forehead and powdered over it?' },
      ],
    },
    lip: {
      found: { ko: '입술이 터져 있다. 피가 아직 덜 말랐다.', en: 'Her lip is split. The blood isn\'t even dry.' },
      tag: { ko: '마지막 밤', en: 'The last night' },
      mem: [
        { bg: 'mem_lip', s: 'sun', inner: 1, ko: '계단 밑. 누가 내 입을 틀어막았다. 크고 뜨거운 손.', en: 'The foot of the stairs. Someone clamped my mouth shut. A big, hot hand.' },
        { s: 'sun', inner: 1, ko: '반지가 이에 닿았다. 금반지. 장가갈 때 내가 맞춰 준 반지.', en: 'A ring against my teeth. Gold. The ring I paid for when he got married.' },
        { s: 'sun', inner: 1, ko: '나는 물었다. 일흔여섯 해 만에 처음으로, 물었다.', en: 'I bit. For the first time in seventy-six years, I bit.' },
        { sfx: 'bite', shake: 1, ko: '살이 찢기는 맛. 짜고 뜨거운 맛.', en: 'The taste of tearing skin. Salty. Hot.' },
        { s: 'man', ko: '아아악—!', en: 'Aaagh—!' },
        { s: 'sun', inner: 1, ko: '그 손에 내 이 자국이 남았다. 오래 갈 거다.', en: 'My teeth are in that hand now. The marks will last.' },
      ],
      after: [
        { inner: 1, ko: '입술의 피는 할머니 것이 아니었다.', en: 'The blood on her lips wasn\'t hers.' },
        { inner: 1, ko: '누군가의 손에, 아직 이 자국이 있다.', en: 'Somewhere, someone\'s hand still carries those marks.' },
      ],
    },
    neck: {
      found: { ko: '목이다. 손가락 모양으로, 빙 둘러.', en: 'Her throat. Finger-shaped marks, all the way round.' },
      tag: { ko: '마지막', en: 'The end' },
      mem: [
        { bg: 'mem_neck', sfx: 'static', s: 'sun', inner: 1, ko: '거실 바닥. 텔레비전이 지지직거렸다.', en: 'The living room floor. The TV hissing static.' },
        { s: 'sun', inner: 1, ko: '손이 목을 감았다. 그런데 이상하지. 그 손이 아니었다.', en: 'Hands closed around my throat. But it was strange. Not those hands.' },
        { s: 'sun', inner: 1, ko: '더 작고, 더 차가운 손. 고무 냄새가 났다.', en: 'Smaller hands. Colder. They smelled of rubber.' },
        { s: 'sun', inner: 1, ko: '왼손 넷째 손가락에 뭔가 감겨 있었다. 반창고.', en: 'Something was wrapped around the fourth finger of the left hand. A bandage.' },
        { s: 'sun', ko: '…너는, 누구냐.', en: '...Who are you?' },
        { sfx: 'static', ko: '대답은 없었다. 텔레비전 소리만.', en: 'No answer. Only the static.' },
      ],
      after: [
        { inner: 1, ko: '목에 손가락 자국. 작은 손이다. 여자 손만 한.', en: 'Finger marks on her throat. Small hands. A woman\'s size.' },
        { inner: 1, sfx: 'heart', ko: '나는 내 왼손을 내려다보았다.', en: 'I looked down at my left hand.' },
        { inner: 1, ko: '고무장갑 안에서, 반창고가 축축했다.', en: 'Inside the rubber glove, the bandage was damp.' },
      ],
    },
  },

  timeUp: [
    { s: 'kang', sfx: 'phone', ko: '윤서 씨, 3시 40분이에요. 마무리해요.', en: 'Yunseo, it\'s 3:40. Start wrapping up.' },
  ],
  cover: [
    { inner: 1, ko: '규정대로라면, 닦아 낸 자리는 다시 덮어야 한다.', en: 'By the book, every place I wiped has to be covered again.' },
    { inner: 1, ko: '분첩으로 덮은 자리는 유족이 못 본다. 덮지 않은 자리는, 본다.', en: 'Whatever I cover with the puff, the family won\'t see. Whatever I leave, they will.' },
  ],

  viewing: [
    { bg: 'viewing', tag: { ko: '새벽 4시', en: '4:00 a.m.' }, ko: '새벽 4시. 유족이 관 곁에 섰다.', en: '4:00 a.m. The family gathered around the coffin.' },
    { inner: 1, ko: '아들 이정훈. 며느리 최미경. 손녀 이하은, 열일곱.', en: 'Her son, Lee Jeong-hoon. His wife, Choi Mi-kyung. Their daughter Ha-eun, seventeen.' },
    { inner: 1, ko: '아들의 오른손에 붕대가 감겨 있었다.', en: 'The son\'s right hand was wrapped in a bandage.' },
    { if: 'lip', inner: 1, ko: '물린 자리만큼, 두툼하게.', en: 'Thick. About the size of a bite.' },
    { face: 1, inner: 1, ko: '유족이 할머니 얼굴을 내려다보았다.', en: 'They looked down at her face.' },
  ],

  endings: {
    neck: {
      name: { ko: '작은 손', en: 'Small Hands' },
      lines: [
        { bg: 'viewing', s: 'kyung', shake: 1, ko: '어머님 목이… 저게 뭐예요?', en: 'Mother\'s neck... what is that?' },
        { s: 'hoon', ko: '넘어지신 거라고 했잖아! 계단에서!', en: 'They said she fell! On the stairs!' },
        { inner: 1, ko: '모두가 아들의 붕대를 봤다. 아들은 붕대 감은 손을 등 뒤로 숨겼다.', en: 'Everyone looked at the son\'s bandage. He hid it behind his back.' },
        { s: 'eun', ko: '아니야.', en: 'No.' },
        { s: 'eun', ko: '아빠 손은 저렇게 작지 않아.', en: 'Dad\'s hands aren\'t that small.' },
        { inner: 1, ko: '하은이 고개를 들어 나를 봤다. 내 손을 봤다.', en: 'Ha-eun looked up at me. At my hands.' },
        { s: 'eun', ko: '언니 손… 작네요.', en: 'Your hands are... small.' },
        { face: 1, eyes: 1, cut: 1, shake: 1, inner: 1, ko: '고무장갑 안에서, 반창고가 젖어 갔다.', en: 'Inside my glove, the bandage was getting wetter.' },
      ],
    },
    hand: {
      name: { ko: '물린 손', en: 'The Bitten Hand' },
      lines: [
        { bg: 'viewing', see: 'forehead', s: 'kyung', ko: '이마에 저거, 꿰맨 자국이에요? 병원에선 그런 말 없었잖아요.', en: 'Are those stitches on her forehead? The hospital never said anything about stitches.' },
        { bg: 'viewing', see: 'lip', s: 'eun', ko: '입술에 피… 할머니가 누굴 문 거야?', en: 'Blood on her lips... Did Grandma bite someone?' },
        { bg: 'viewing', inner: 1, ko: '하은의 눈이 아빠의 붕대로 갔다.', en: 'Ha-eun\'s eyes went to her father\'s bandage.' },
        { s: 'hoon', ko: '하은아, 이건 개가…', en: 'Ha-eun, a dog did this, I—' },
        { s: 'eun', ko: '우리 집 개 없잖아.', en: 'We don\'t have a dog.' },
        { ko: '하은이 책가방 안주머니에서 누런 봉투를 꺼냈다. 그리고 휴대폰을 들었다.', en: 'Ha-eun pulled a brown envelope from the inside pocket of her school bag. Then she took out her phone.' },
        { s: 'eun', ko: '여보세요. 경찰이죠.', en: 'Hello? Police?' },
        { if: 'eye', inner: 1, ko: '할머니가 끝까지 지킨 집문서였다.', en: 'It was the deed. The one her grandmother had kept safe to the end.' },
        { ifnot: 'eye', inner: 1, ko: '저 봉투에 뭐가 들었는지, 나는 모른다.', en: 'I didn\'t know what was in that envelope.' },
      ],
    },
    old: {
      name: { ko: '같은 자리', en: 'The Same Spot' },
      lines: [
        { bg: 'viewing', see: 'eye', inner: 1, ko: '며느리가 손톱을 주먹 안으로 감췄다.', en: 'The daughter-in-law curled her nails into her fists.' },
        { bg: 'viewing', s: 'hoon', ko: '어머니… 곱게 좀 해 달라고 했잖아요.', en: 'Mom... I asked them to make you look nice.' },
        { see: 'cheek', inner: 1, ko: '아들이 손바닥으로 어머니 볼을 덮었다. 꼭 그 멍 자리를.', en: 'The son covered his mother\'s cheek with his palm. Exactly where the bruise was.' },
        { s: 'eun', ko: '할머니, 아팠어?', en: 'Grandma, did it hurt?' },
        { inner: 1, ko: '아무도 대답하지 않았다. 다들, 알고 있었다는 얼굴이었다.', en: 'No one answered. Every face said they had known all along.' },
      ],
    },
    fine: {
      name: { ko: '고운 얼굴', en: 'A Lovely Face' },
      lines: [
        { bg: 'viewing', s: 'hoon', ko: '어머니… 곱네요. 고맙습니다.', en: 'Mom... you look lovely. Thank you.' },
        { inner: 1, ko: '아들이 붕대 감은 손으로 어머니 볼을 쓰다듬었다.', en: 'The son stroked his mother\'s cheek with his bandaged hand.' },
        { if: 'lip', inner: 1, ko: '그 붕대 밑에 무엇이 있는지, 나는 안다.', en: 'I know what\'s under that bandage.' },
        { if: 'neck', inner: 1, ko: '…그리고 할머니 목에 무엇이 있었는지도.', en: '...And what was on her throat.' },
        { s: 'eun', ko: '할머니, 진짜 자는 것 같다.', en: 'Grandma looks like she\'s just asleep.' },
        { inner: 1, ko: '관 뚜껑이 닫혔다. 진실은 분 아래에 묻혔다.', en: 'The lid closed. Whatever was true stayed buried under the powder.' },
      ],
    },
  },

  teaser: [
    { bg: 'cold', tag: null, ko: '새벽 4시 40분. 안치 냉장실 앞.', en: '4:40 a.m. In front of the cold storage.' },
    { s: 'kang', ko: '다음 분. 둘째 칸이에요.', en: 'Next one. Second drawer.' },
    { s: 'kang', ko: '신부래요. 결혼식이 모레였대.', en: 'A bride. Her wedding was the day after tomorrow.' },
    { sfx: 'knock', shake: 1, ko: '둘째 칸 문이, 안에서 두드려졌다.', en: 'The second drawer knocked. From the inside.' },
    { inner: 1, ko: '똑. 똑. 똑.', en: 'Knock. Knock. Knock.' },
  ],
};
