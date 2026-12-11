// Story text (ko/en): intro cards before room 1, one note per room from a former lodger, ending lines.
// Written by 총괄 2026-12-10 (사용자 "스토리는 있는거지?").
export const STORY = {
  ko: {
    intro: [
      '비 오는 밤. 월세 3만 원짜리 하숙집.',
      '주인 할머니: "자정 넘으면 방문 열지 마. 식구들 밥 먹는 시간이야."',
      '00:00. 방문 밖에서 숟가락 소리.',
    ],
    // the first five teach the rules in a lodger's words (12-11 사용자 "소리나면 온다던가 숨을 장소필요하다던가.. 뭔 탈출조건 근데 뭐야"); the story lines stay
    notes: [
      '101호 쪽지: 할머니는 늘 같은 길로 돌아. 아래층 한 바퀴, 위층 한 바퀴. 위층에서 발소리가 나는 동안은 아래층이 비어 있어. 열쇠꾸러미는 현관에 걸려 있곤 했어.',
      '102호 쪽지: 서랍 하나 여는 소리에도 할머니가 와. 숟가락 소리가 가까워지면 숨어. 이불 더미 · 벽장 · 욕조에 숨으면 못 찾아. 보는 앞에서만 들어가지 마. 방 열쇠는 이 방 어딘가에.',
      '103호 쪽지: 밥솥에 밥이 늘 가득해. 누가 먹는지는 아무도 몰라. 계단 불을 켜는 퓨즈는 욕실에 있어. 불 없이 계단에 오른 사람은 안 돌아왔어.',
      '104호 쪽지: 배수구에서 누가 내 이름을 불러. 숨어 있을 때 할머니가 코앞에 오면 숨을 참아. 너무 오래 참으면 헉 소리가 나.',
      '계단 벽 낙서: 어제는 열세 칸. 오늘은 열네 칸. 쫓기면 문을 닫아, 할머니도 문 앞에선 멈칫해. 한 번 놓치면 한참 위층에 있어.',
      '201호 쪽지: 빨랫줄에 걸린 옷, 전부 하숙생들 옷이야. 할머니 방 열쇠는 이 세탁실 빨래 틈에 있어.',
      '할머니 방 장부: 이름마다 빨간 줄. 맨 아래 한 칸만 비어 있음.',
      '202호 쪽지: 다락 인형마다 이름표. 다 아는 이름이야.',
      '관리인 메모: 보일러가 꺼지면 집이 배고파져.',
      '마지막 쪽지: 해를 기다리지 마. 대문은 빗장 열쇠로만 열려. 나가면 절대 뒤돌아보지 마.',
    ],
    // ten scraps of the ledger's first page, one hidden on the floor of each room: all ten = the true ending (trueEnd after ending)
    secrets: [
      '찢어진 종이 1/10: 장부 첫 장이 찢겨 있다. 누가 조각을 집 안 곳곳에 숨겼다.',
      '찢어진 종이 2/10: 1974년 봄. 이 집 첫 하숙생이 들어왔다. 열아홉 살 여자.',
      '찢어진 종이 3/10: 주인은 친절했다. 밤마다 밥을 차려 줬다. 늘 자정 넘어서.',
      '찢어진 종이 4/10: 밥을 먹은 하숙생은 다음 날부터 나가지 않았다. 못 나간 게 아니라 안 나갔다.',
      '찢어진 종이 5/10: 첫 하숙생만 밥을 안 먹었다. 숟가락만 들고 있었다.',
      '찢어진 종이 6/10: 주인이 죽던 밤, 장부가 그 여자 손에 넘어갔다.',
      '찢어진 종이 7/10: 장부를 쥔 사람이 주인이 된다. 주인은 늙지도 죽지도 않는다.',
      '찢어진 종이 8/10: 그 여자는 지금도 첫 줄의 이름을 지우고 싶어 한다. 자기 이름을.',
      '찢어진 종이 9/10: 첫 장을 다 모아 대문 밖에서 태우면 끝난다고 들었다.',
      '찢어진 종이 10/10: 내가 못 하면, 이 종이를 찾은 네가 해 줘. — 1999년 102호',
    ],
    trueEnd: [
      '주머니 속 종이 열 장을 맞추니 장부 첫 장이 됐다.',
      '맨 첫 줄, 1974년 열아홉 살. 할머니의 이름.',
      '대문 밖에서 불을 붙였다. 등 뒤에서 할머니가 처음으로 웃었고, 하숙집의 불이 하나씩 꺼졌다.',
    ],
    ending: [
      '{time}. 대문이 열렸다.',
      '마당을 쓸던 할머니: "또 와. 방은 늘 비워 둘게."',
      '장부 맨 아래 빈칸에, 내 이름.',
    ],
  },
  en: {
    intro: [
      'A rainy night. A room for thirty dollars a month.',
      'The landlady: "Don\'t open your door after midnight. That\'s when the family eats."',
      '00:00. The clink of spoons outside your door.',
    ],
    notes: [
      'Note from 101: She always walks the same way. One round downstairs, one round upstairs. While you hear her steps above, downstairs is empty. The key ring used to hang by the entrance.',
      'Note from 102: Even a drawer sliding open brings her. When the spoon gets closer, hide. In the quilts, a closet or the bathtub she cannot find you. Just never get in while she is watching. Your room key is somewhere in this room.',
      'Note from 103: The rice cooker is always full. Nobody knows who eats it. The fuse for the stair light is in the bathroom. Whoever climbed those stairs in the dark never came back.',
      'Note from 104: Something in the drain keeps calling my name. If she stands right by your hiding place, hold your breath. Hold it too long and you gasp.',
      'Scrawled on the stairwell: Thirteen steps yesterday. Fourteen today. If she chases you, shut a door. Even she stops at a door. Once she loses you, she stays upstairs a long while.',
      'Note from 201: Every shirt on the clothesline belongs to a lodger. The key to her room is in this laundry room, in the washing.',
      "The landlady's ledger: a red line through every name. One empty row at the bottom.",
      'Note from 202: Every doll in the attic has a name tag. I know all the names.',
      "Caretaker's memo: When the boiler goes out, the house gets hungry.",
      "Last note: Don't wait for the sun. Only the bar key opens the gate. Once you're out, don't look back.",
    ],
    secrets: [
      'Torn paper 1/10: The first page of the ledger is torn out. Someone hid the pieces all over the house.',
      'Torn paper 2/10: Spring 1974. The first lodger moves in. A girl of nineteen.',
      'Torn paper 3/10: The owner was kind. She cooked dinner every night. Always after midnight.',
      "Torn paper 4/10: The lodgers who ate never left the house again. Not couldn't. Didn't.",
      "Torn paper 5/10: Only the first lodger never ate. She just held her spoon.",
      'Torn paper 6/10: The night the owner died, the ledger passed into her hands.',
      'Torn paper 7/10: Whoever holds the ledger owns the house. The owner never ages, never dies.',
      'Torn paper 8/10: She still wants the name on the first line crossed out. Her own name.',
      "Torn paper 9/10: They say if you gather the whole first page and burn it outside the gate, it ends.",
      "Torn paper 10/10: If I can't do it, you do it, whoever finds this. — Room 102, 1999",
    ],
    trueEnd: [
      'The ten scraps in your pocket fit together into the ledger\'s first page.',
      'The first line: 1974, nineteen years old. The landlady\'s name.',
      'You set it alight outside the gate. Behind you she laughed for the first time, and the lights of the house went out one by one.',
    ],
    ending: [
      '{time}. The gate is open.',
      'The landlady, sweeping the yard: "Come again. I\'ll keep your room ready."',
      'In the empty row at the bottom of the ledger: your name.',
    ],
  },
}
