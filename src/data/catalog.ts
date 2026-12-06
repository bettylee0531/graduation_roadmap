import type { Course, CourseGroup } from "./types.ts";

interface Spec {
  id: string;
  name: string;
  credits: number;
  division: string;
  yearTerm: string;
  offered: Array<1 | 2>;
  tags?: string[];
  prereqs?: string[];
  basicArea?: string;
  seniorSpringOnly?: boolean;
  springOnly?: boolean;
  satisfiesEdutech?: boolean;
  note?: string;
}

function make(group: CourseGroup, rows: Spec[]): Course[] {
  return rows.map((row) => ({
    id: row.id,
    code: row.id,
    name: row.name,
    credits: row.credits,
    group,
    division: row.division,
    yearTerm: row.yearTerm,
    offered: row.offered,
    tags: row.tags ?? [],
    prereqs: row.prereqs ?? [],
    basicArea: row.basicArea,
    seniorSpringOnly: row.seniorSpringOnly,
    springOnly: row.springOnly,
    satisfiesEdutech: row.satisfiesEdutech,
    note: row.note,
  }));
}

const basicMajor =
  "시트에서 필수로 표시된 전공 과목. 교과교육(논리및논술, 교재연구및지도법)은 기본이수에서 빼 두었다. 공식 영역표는 학과 확인이 남아 있다.";

const basicTeaching =
  "본인 시트에 교육공학과 기본이수로 적혀 있다. 학점은 교직으로만 계산하고 전공 50에는 넣지 않는다.";

export const CATALOG: Course[] = [
  ...make("edutech", [
    { id: "BHGA18033", name: "교육공학", credits: 3, division: "전필", yearTerm: "1-1", offered: [1], tags: ["basic-edu"], basicArea: "교육공학", note: basicMajor },
    { id: "BHGA10214", name: "교육과컴퓨터어플리케이션", credits: 3, division: "전선", yearTerm: "1-1", offered: [1] },
    { id: "BHGA54821", name: "미래사회와교육", credits: 3, division: "전선", yearTerm: "1-1", offered: [1], tags: ["native-edutech"], note: "1학기 개설. 교육공학 원어 요건은 면제지만 자발적으로 원어강의로 듣는다. 영어 과목명은 원어 근거가 아니다." },
    { id: "BHGA11350", name: "평생교육론", credits: 3, division: "전선", yearTerm: "1-1", offered: [1], tags: ["basic-edu"], basicArea: "평생교육", note: basicMajor },
    { id: "BHGA32193", name: "교수-학습이론", credits: 3, division: "전필", yearTerm: "1-2", offered: [2], tags: ["basic-edu"], basicArea: "교수학습", note: basicMajor },
    { id: "BHGA48035", name: "원격교육론", credits: 3, division: "전필", yearTerm: "1-2", offered: [2] },
    { id: "BHGA26015", name: "기업교육론", credits: 3, division: "전선", yearTerm: "1-2", offered: [2] },
    { id: "BHGA48029", name: "교육공학논리및논술", credits: 3, division: "전필", yearTerm: "2-1", offered: [1], tags: ["subject-edutech"], note: "교과교육 논리및논술에 대응한다." },
    { id: "BHGA61359", name: "교수매체제작및현장적용", credits: 3, division: "전선", yearTerm: "2-1", offered: [1] },
    { id: "BHGA11881", name: "인적자원개발론", credits: 3, division: "전선", yearTerm: "2-1", offered: [1] },
    { id: "BHGA48037", name: "평생교육방법론", credits: 3, division: "전선", yearTerm: "2-1", offered: [1] },
    { id: "BHGA48032", name: "교수설계", credits: 3, division: "전필", yearTerm: "2-2", offered: [2] },
    { id: "BHGA32239", name: "교육연구방법", credits: 3, division: "전선", yearTerm: "2-2", offered: [2], tags: ["basic-edu"], basicArea: "교육연구", note: basicMajor },
    { id: "BHGA61360", name: "디지털그래픽제작및교육활용", credits: 3, division: "전선", yearTerm: "2-2", offered: [2] },
    { id: "BHGA50569", name: "성인학습및상담", credits: 3, division: "전선", yearTerm: "2-2", offered: [2] },
    { id: "BHGA48030", name: "평생교육프로그램개발론", credits: 3, division: "전선", yearTerm: "2-2", offered: [2] },
    { id: "BHGA10222", name: "교육통계및컴퓨터데이터분석", credits: 3, division: "전필", yearTerm: "3-1", offered: [1] },
    { id: "BHGA61357", name: "뉴미디어와디지털교과서활용", credits: 3, division: "전선", yearTerm: "3-1", offered: [1] },
    { id: "BHGA48036", name: "웹기반학습콘텐츠개발", credits: 3, division: "전선", yearTerm: "3-1", offered: [1] },
    { id: "BHGA51046", name: "평생교육경영론", credits: 3, division: "전선", yearTerm: "3-1", offered: [1] },
    { id: "BHGA61361", name: "교육공학교재연구및지도법", credits: 3, division: "전필", yearTerm: "3-2", offered: [2], tags: ["subject-edutech"], note: "교과교육 교재연구및지도법에 대응한다." },
    { id: "BHGA65746", name: "미래교육과교육공학과수업의실제", credits: 3, division: "전선", yearTerm: "3-2", offered: [2] },
    { id: "BHGA51050", name: "교육공학동향연구", credits: 3, division: "전선", yearTerm: "4-2", offered: [2] },
    { id: "BHGA10246", name: "평생교육실습", credits: 3, division: "전선", yearTerm: "4-2", offered: [2] },
  ]),
  ...make("english", [
    { id: "BHFA61439", name: "영미문화교육", credits: 3, division: "전선", yearTerm: "1-1", offered: [1], tags: ["basic-eng"], basicArea: "영미문화" },
    { id: "BHFA54611", name: "영어교육전공독해1", credits: 3, division: "전선", yearTerm: "1-1", offered: [1], tags: ["basic-eng"], basicArea: "영어독해" },
    { id: "BHFA54610", name: "영어교육학입문", credits: 3, division: "전선", yearTerm: "1-1", offered: [1] },
    { id: "BHFA54612", name: "영어교육전공독해2", credits: 3, division: "전선", yearTerm: "1-2", offered: [2], tags: ["basic-eng"], basicArea: "영어독해" },
    { id: "BHFA32603", name: "영어작문", credits: 3, division: "전선", yearTerm: "1-2", offered: [2], tags: ["basic-eng", "native-english"], basicArea: "영어작문", note: "26-2 분반은 원어강의로 확인됐다. 통과하면 영어교육 다전공 원어강의 요건이 채워진다." },
    { id: "BHFA32605", name: "영어학개론", credits: 3, division: "전선", yearTerm: "1-2", offered: [2], tags: ["basic-eng"], basicArea: "영어학개론" },
    { id: "BHFA65156", name: "스토리텔링과영어교육", credits: 3, division: "전선", yearTerm: "2-1", offered: [1] },
    { id: "BHFA04265", name: "영어교육론", credits: 3, division: "전선", yearTerm: "2-1", offered: [1], tags: ["subject-english"], prereqs: ["BHFA54610"], note: "선수: 영어교육학입문. 교과교육 교육론." },
    { id: "BHFA12938", name: "영어문법", credits: 3, division: "전선", yearTerm: "2-1", offered: [1], tags: ["basic-eng"], basicArea: "영어문법" },
    { id: "BHFA48186", name: "영어음성음운론", credits: 3, division: "전선", yearTerm: "2-1", offered: [1], tags: ["basic-eng"], basicArea: "영어음성음운" },
    { id: "BHFA04266", name: "영어교육방법론", credits: 3, division: "전필", yearTerm: "2-2", offered: [2], prereqs: ["BHFA04265"], note: "선수: 영어교육론. 다전공 50학점에는 들어가지만, 전필 구분은 학과 확인이 남아 있다." },
    { id: "BHFA48188", name: "영어듣기말하기지도법", credits: 3, division: "전필", yearTerm: "2-2", offered: [2] },
    { id: "BHFA61437", name: "영문법의이해와영어교육현장적용", credits: 3, division: "전선", yearTerm: "2-2", offered: [2] },
    { id: "BHFA04238", name: "영문학개론", credits: 3, division: "전선", yearTerm: "2-2", offered: [2], tags: ["basic-eng"], basicArea: "영문학개론" },
    { id: "BHFA61443", name: "현장영어교재제작실습1", credits: 1, division: "전선", yearTerm: "2-2", offered: [2] },
    { id: "BHFA48199", name: "영어수업설계및실기1", credits: 3, division: "전필", yearTerm: "3-1", offered: [1] },
    { id: "BHFA61441", name: "제2언어습득의이해와영어교육현장적용", credits: 3, division: "전필", yearTerm: "3-1", offered: [1] },
    { id: "BHFA61438", name: "교사를위한영어구문론", credits: 3, division: "전선", yearTerm: "3-1", offered: [1], prereqs: ["BHFA32605"], note: "선수: 영어학개론." },
    { id: "BHFA48190", name: "영어읽기쓰기지도법", credits: 3, division: "전선", yearTerm: "3-1", offered: [1], prereqs: ["BHFA04265"], note: "선수: 영어교육론." },
    { id: "BHFA54640", name: "영어회화", credits: 3, division: "전선", yearTerm: "3-1", offered: [1], tags: ["basic-eng"], basicArea: "영어회화" },
    { id: "BHFA61453", name: "혁신적영어교수학습세미나", credits: 2, division: "전선", yearTerm: "3-1", offered: [1] },
    { id: "BHFA48194", name: "영어평가", credits: 3, division: "전필", yearTerm: "3-2", offered: [2], prereqs: ["BHFA48190", "BHFA04266"], note: "선수: 영어읽기쓰기지도법과 영어교육방법론을 모두 이수." },
    { id: "BHFA65748", name: "미래교육과영어과수업의실제", credits: 3, division: "전선", yearTerm: "3-2", offered: [2] },
    { id: "BHFA63053", name: "사랑,모험,판타지소설과영어교육", credits: 3, division: "전선", yearTerm: "3-2", offered: [2] },
    { id: "BHFA61454", name: "영어교과중심융합인재교육", credits: 2, division: "전선", yearTerm: "3-2", offered: [2] },
    { id: "BHFA04268", name: "영어교재연구및지도법", credits: 3, division: "전선", yearTerm: "3-2", offered: [2], tags: ["subject-english"], note: "교과교육 교재연구및지도법." },
    { id: "BHFA48193", name: "영어수업설계및실기2", credits: 3, division: "전선", yearTerm: "3-2", offered: [2] },
    { id: "BHFA04285", name: "영어학세미나", credits: 3, division: "전선", yearTerm: "3-2", offered: [2], prereqs: ["BHFA61438"], note: "선수: 교사를위한영어구문론." },
    { id: "BHFA61444", name: "현장영어교재제작실습2", credits: 1, division: "전선", yearTerm: "3-2", offered: [2] },
    { id: "BHFA51018", name: "영어수업설계및실기3", credits: 3, division: "전필", yearTerm: "4-1", offered: [1], prereqs: ["BHFA48199", "BHFA48193"], note: "선수: 영어수업설계및실기1과 2를 모두 이수." },
    { id: "BHFA61442", name: "ICT활용영어교육실습", credits: 3, division: "전선", yearTerm: "4-1", offered: [1] },
    { id: "BHFA61440", name: "영어학이론과원리의현장적용", credits: 3, division: "전필", yearTerm: "4-2", offered: [2] },
    { id: "BHFA47952", name: "영어논리및논술", credits: 3, division: "전선", yearTerm: "4-2", offered: [2], tags: ["subject-english"], note: "교과교육 논리및논술. 2학기에만 개설." },
  ]),
  ...make("teaching", [
    { id: "BHAA09576", name: "교육학개론", credits: 2, division: "지교", yearTerm: "1-1·2", offered: [1, 2], tags: ["theory", "basic-edu"], basicArea: "교육학개론", note: basicTeaching },
    { id: "BHAA09567", name: "교육심리", credits: 2, division: "지교", yearTerm: "1-1·2", offered: [1, 2], tags: ["theory", "basic-edu"], basicArea: "교육심리", note: `${basicTeaching} 서울대 겨울 계절학기로 들어도 교직으로 인정된다.` },
    { id: "BHAA57311", name: "학교폭력예방및학생의이해", credits: 2, division: "지교", yearTerm: "1-1·2", offered: [1, 2], tags: ["disposition"] },
    { id: "BHAA16904", name: "교육과정", credits: 2, division: "지교", yearTerm: "2-1·2", offered: [1, 2], tags: ["theory", "basic-edu"], basicArea: "교육과정", note: basicTeaching },
    { id: "BHAA39610", name: "교육봉사1", credits: 1, division: "지교", yearTerm: "2-1·2", offered: [1, 2], tags: ["practice"], note: "유경의 교육실습 영역 구성에 포함. 1학점당 봉사 30시간." },
    { id: "BHAA39611", name: "교육봉사2", credits: 1, division: "지교", yearTerm: "2-1·2", offered: [1, 2], tags: ["practice"], note: "유경의 4학점 구성에는 넣지 않는다. 추가하면 교육실습 학점에 더해진다." },
    { id: "BHAA09574", name: "교육평가", credits: 2, division: "지교", yearTerm: "2-1·2", offered: [1, 2], tags: ["theory", "basic-edu"], basicArea: "교육평가", note: `${basicTeaching} 서울대 겨울 계절학기로 들어도 교직으로 인정된다.` },
    { id: "BHAA09578", name: "교육행정및교육경영", credits: 2, division: "지교", yearTerm: "2-1·2", offered: [1, 2], tags: ["theory"] },
    { id: "BHAA09606", name: "창의성과교육", credits: 2, division: "지교", yearTerm: "2-1·2", offered: [1, 2], tags: ["theory"], note: "이수하지 않는다. 추가로 확인할 항목이 아니다." },
    {
      id: "BHAA09561",
      name: "교육방법및교육공학",
      credits: 2,
      division: "지교",
      yearTerm: "3-1·2",
      offered: [1, 2],
      tags: ["theory", "basic-edu"],
      basicArea: "교육방법및교육공학",
      satisfiesEdutech: true,
      note: "확인됨. 2학점은 교직이론만 채우고 전공 50에는 들어가지 않는다. 교육방법 및 교육공학 영역은 이 과목으로 충족한다.",
    },
    { id: "BHAA09571", name: "교육철학및교육사", credits: 2, division: "지교", yearTerm: "3-1·2", offered: [1, 2], tags: ["theory"] },
    { id: "BHAA48026", name: "교직실무", credits: 1, division: "지교", yearTerm: "3-1·2", offered: [1, 2], tags: ["disposition"] },
    { id: "BHAA65744", name: "디지털교육", credits: 1, division: "지교", yearTerm: "3-1·2", offered: [1, 2], tags: ["disposition"], note: "서울대 겨울 계절학기로 들어도 교직으로 인정된다." },
    { id: "BHAA45082", name: "특수교육학개론", credits: 2, division: "지교", yearTerm: "3-1·2", offered: [1, 2], tags: ["disposition"] },
    { id: "BHAA09613", name: "현장참관실습", credits: 1, division: "지교", yearTerm: "3-1", offered: [1], tags: ["practice"], springOnly: true, note: "영어교육과 필수. 교육실습 4학점에 포함. 1학기 개설로 경고한다." },
    { id: "BHAA09564", name: "교육사회", credits: 2, division: "지교", yearTerm: "4-1·2", offered: [1, 2], tags: ["theory", "basic-edu"], basicArea: "교육사회", note: basicTeaching },
    { id: "BHAA09565", name: "교육실습", credits: 2, division: "지교", yearTerm: "4-1", offered: [1], tags: ["practice"], seniorSpringOnly: true, note: "4학년 1학기에만 연다. 유경은 28-1." },
    { id: "BHAA48535", name: "생활지도및상담", credits: 2, division: "지교", yearTerm: "4-1·2", offered: [1, 2], tags: ["theory"] },
  ]),
];

export const COURSE_MAP = new Map(CATALOG.map((course) => [course.id, course]));

export const SNU_WINTER_IDS = new Set(["BHAA09567", "BHAA09574", "BHAA65744"]);

export const GROUP_LABELS: Record<CourseGroup, string> = {
  edutech: "교육공학",
  english: "영어교육",
  teaching: "교직",
};
