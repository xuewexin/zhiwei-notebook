import type { Folder, Question, QuestionType } from '../types';
import { addDays, dayKey, EBBINGHAUS_DAYS } from '../shared/review.js';
import { appStorage, isDemo } from './appStorage';

const subjects = [
  ['math', '数学', 'Sigma', '#3567b6'],
  ['physics', '物理', 'Atom', '#11806f'],
  ['english', '英语', 'Languages', '#8f5ca4'],
  ['chinese', '语文', 'BookOpen', '#b25d34'],
] as const;

type Sample = [
  subject: typeof subjects[number][0], type: QuestionType, title: string,
  prompt: string, answer: string, reflection: string, difficulty: number, dueIn: number, stage: number,
];

const samples: Sample[] = [
  ['math', 'choice', '三角函数的最小正周期',
    '函数 y = 2 sin(2x + π/3) 的最小正周期是（　）\n\nA. π/2　 B. π　 C. 2π　 D. 4π',
    'B。周期 T = 2π ÷ |2| = π。', '先圈出 x 的系数。振幅和相位不影响周期。', 3, -2, 0],
  ['physics', 'solution', '骑行记录里的平均速度',
    '一辆自行车在笔直的路上向东行驶，前 6 km 用了 20 min，后 6 km 用了 30 min。求全程的平均速度。',
    '总位移为 12 km，时间为 50/60 h，所以平均速度为 14.4 km/h，方向向东。', '两段用时不同，不能直接平均两个速度。', 3, -1, 1],
  ['english', 'blank', '定语从句中的关系副词',
    'This is the library ____ we first met.（填一个关系副词）',
    'where。先行词表示地点，从句中缺少地点状语。', '把先行词放回从句，检查是缺宾语还是地点状语。', 2, 0, 0],
  ['chinese', 'choice', '辨析成语的适用对象',
    '下列哪一项最适合形容书籍极多？\n\nA. 汗牛充栋　 B. 星罗棋布　 C. 一目十行　 D. 目不暇接',
    'A。汗牛充栋形容藏书非常多。', '星罗棋布侧重分布广，题目强调数量。', 2, 0, 2],
  ['math', 'blank', '等差数列的通项公式',
    '等差数列的第 3 项为 8，第 7 项为 20，则第 10 项为 ____。',
    '29。公差为 (20 − 8) ÷ (7 − 3) = 3，第 10 项为 20 + 3 × 3。', '两项之间的间隔数等于下标之差。', 3, 0, 0],
  ['physics', 'choice', '平抛运动的水平分量',
    '忽略空气阻力，小球水平抛出后，水平方向的速度如何变化？\n\nA. 增大　 B. 减小　 C. 不变　 D. 先减小后增大',
    'C。重力沿竖直方向，水平方向加速度为零。', '区分速度大小和速度的水平分量。', 2, 0, 1],
  ['english', 'choice', '过去进行时的使用',
    'I ____ a letter when the doorbell rang.\n\nA. write　 B. am writing　 C. was writing　 D. have written',
    'C。门铃响起时，写信这个动作正在进行。', '先用 rang 确定过去时间，再判断动作是否持续。', 2, 1, 1],
  ['chinese', 'solution', '雨后小巷的动静描写',
    '“巷子静了。屋檐还在滴水，一滴，一滴，落在空瓦盆里。”作者怎样写出雨后的安静？',
    '以声衬静。滴水声清晰可闻，“一滴，一滴”的反复放慢了节奏，突出了小巷的幽静。', '赏析题要结合原句，说清具体效果。', 4, 1, 3],
  ['math', 'solution', '用配方法求二次函数最值',
    '求函数 y = x² − 6x + 11 的最小值，并写出此时 x 的值。',
    '配方可得 y = (x − 3)² + 2。平方项非负，当 x = 3 时，函数取最小值 2。', '配方时加上 9 后还要减去 9。', 3, 2, 2],
  ['physics', 'blank', '路程与位移',
    '沿周长 400 m 的标准跑道跑完一圈回到起点，位移大小为 ____ m。',
    '0。起点与终点重合，位移为零。', '位移只与起点和终点有关。', 1, 2, 4],
  ['english', 'blank', '现在完成时与时间标志词',
    'We ____ (live) here since 2020, and we still live here.（用现在完成时）',
    'have lived。since 引出起点，动作一直延续到现在。', '主语是 we，助动词应选 have。', 2, 3, 2],
  ['chinese', 'choice', '辨认修辞手法',
    '“春风踮起脚，悄悄推开窗。”这句话主要运用了哪种修辞？\n\nA. 比喻　 B. 拟人　 C. 反问　 D. 排比',
    'B。踮起脚、推开窗给春风赋予了人的动作。', '找出表现人的动作或情感的关键词。', 1, 3, 4],
  ['math', 'choice', '不放回抽样的概率',
    '袋中有 2 个红球和 3 个白球，随机不放回地取两个球，两个都是红球的概率为（　）\n\nA. 1/5　 B. 4/25　 C. 1/10　 D. 2/5',
    'C。第一次取红球的概率为 2/5，之后只剩 1 个红球，所求为 (2/5) × (1/4) = 1/10。', '第二次抽取时，分子与分母都变了。', 4, 4, 3],
  ['physics', 'solution', '合力与加速度',
    '质量为 2 kg 的小车受到向右 10 N 的拉力，水平阻力为 2 N，求加速度。',
    '水平方向合力为 8 N，根据 F = ma，加速度为 4 m/s²，方向向右。', '先画受力图，再计算合力。', 3, 5, 3],
  ['english', 'choice', '主谓一致中的干扰项',
    'The box of old photos ____ on the desk.\n\nA. is　 B. are　 C. have　 D. be',
    'A。主语的中心词为单数名词 box。', '暂时遮住 of 后面的修饰成分再判断。', 2, 5, 4],
  ['chinese', 'blank', '修改病句中的重复成分',
    '“大家一起共同完成了任务。”保留“一起”，应删去 ____。',
    '共同。“一起”和“共同”在句中意思重复。', '检查相邻修饰语是否表达了同一个意思。', 2, 6, 4],
];

export function createDemoBank(now = new Date()) {
  const iso = (days: number) => addDays(now, days).toISOString();
  const folders: Folder[] = subjects.map(([id, name, icon, color]) => ({
    id, name, icon, color, parentId: null, createdAt: iso(-42), updatedAt: iso(-21),
  }));
  const questions = samples.map<Question>(([folderId, questionType, title, content, answer, note, difficulty, due, stage], i) => {
    const last = iso(due - EBBINGHAUS_DAYS[stage]);
    const id = 'sample-' + i;
    return {
      id, folderId, title, content, contentType: 'text', mdContent: content, questionType,
      answerType: 'text', answerMd: answer, answerContent: answer, reflectionMd: note, reflectionContent: note,
      source: i % 2 ? '单元练习' : '期中复习卷', difficulty, tags: [title],
      mastery: stage === 0 ? 'unmastered' : stage >= 4 ? 'mastered' : 'reviewing',
      reviewStage: stage, lastReviewDate: last, nextReviewDate: iso(due),
      createdAt: iso(-32 + i), updatedAt: last,
      attempts: [{
        id: id + '-a', attemptNumber: 1, date: last, result: stage ? 'correct' : 'wrong',
        mdContent: note, note, timeSpentSeconds: 30 + difficulty * 24,
      }],
    };
  });
  const checkins = [1, 2, 3, 4, 5, 7, 9, 10, 11, 12, 13, 16, 18, 19, 21].map(n => dayKey(addDays(now, -n)));
  return { folders, questions, checkins };
}

export function loadDemo() {
  if (!isDemo) return;
  const bank = createDemoBank();
  appStorage.setItem('zhiwei_questions_clean_v2', JSON.stringify(bank.questions));
  appStorage.setItem('zhiwei_folders_clean_v2', JSON.stringify(bank.folders));
  appStorage.setItem('zhiwei_study_checkins', JSON.stringify(bank.checkins));
  appStorage.setItem('zhiwei_onboarding_completed_v1', 'true');
  appStorage.setItem('zhiwei_user_profile', JSON.stringify({
    name: '林小满', avatar: '/app-icon.png', motto: '今天再试一次昨天没想通的题。',
    joinDate: dayKey(addDays(new Date(), -42)),
  }));
}
