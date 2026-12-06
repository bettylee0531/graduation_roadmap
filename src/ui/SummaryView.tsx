import { confirmedDecisions, openQuestions, prereqChains, sources } from "../data/content.ts";

const facts = [
  ["이름", "유경"],
  ["학교", "건국대학교 사범대학"],
  ["전공", "교육공학, 표시과목 교육학"],
  ["다전공", "영어교육, 표시과목 영어"],
  ["과정", "교원 자격 이수"],
  ["입학", "편입. 26-1부터 재학"],
  ["졸업", "28-2"],
  ["과목 목록", "본인 시트의 2024 교육과정표"],
];

export function SummaryView() {
  return (
    <article className="mx-auto max-w-3xl">
      <p className="text-sm font-medium tracking-wide text-leaf">정리본</p>
      <h2 className="mt-2 text-3xl font-semibold tracking-tight text-pine">졸업까지 확인된 사실</h2>
      <p className="mt-4 leading-7 text-stone-700">
        이 화면의 숫자는 유경의 수강 시트와 건국대학교 공개 요람, 그리고 아래에서 확인 완료로 옮긴 결정을 기준으로 한다.
        시트에 없는 선수과목이나 기본이수 대응은 지어 넣지 않았고, 아직 열린 질문은 맨 아래에 따로 두었다.
        요건 숫자는 설정에서 고칠 수 있다.
      </p>

      <section className="mt-8">
        <h3 className="text-lg font-semibold">기본 정보</h3>
        <dl className="mt-3 divide-y divide-line rounded-2xl border border-line bg-sand">
          {facts.map(([label, value]) => (
            <div key={label} className="grid gap-1 px-4 py-3 sm:grid-cols-[8rem_1fr]">
              <dt className="text-sm text-stone-500">{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-3 text-sm leading-6 text-stone-600">
          편입생의 교육과정 연도는 같은 학년 신입생의 입학연도를 따른다는 요람 문구가 있다. 과목의 개설 학기는 시트의 학년-학기 칸을 따랐다.
        </p>
      </section>

      <section className="mt-8">
        <h3 className="text-lg font-semibold">편입 인정과 26-2까지의 학점</h3>
        <p className="mt-3 leading-7">
          편입 인정 76학점은 모두 교양이고 전공은 없다. 26-1에 19학점, 26-2에 22학점을 들으므로
          26-2까지는 76 + 19 + 22 = 117학점이다. 26-2는 아직 성적이 없는 수강 중이다.
          졸업 최저학점은 140이지만, 전공 50과 다전공 50, 교직 22는 서로 학점이 겹치지 않는 부분이 있어 140을 넘겨 듣게 된다.
        </p>
      </section>

      <section className="mt-8">
        <h3 className="text-lg font-semibold">졸업·교직 요건</h3>
        <ul className="mt-3 space-y-2 leading-7">
          <li>총학점 140. 한 과목이 여러 요건에 들어가도 총학점은 한 번만 센다.</li>
          <li>교육공학 졸업전공 50학점. 전필 7과목이 들어 있다. 영어교육 학점은 여기 넣지 않는다.</li>
          <li>영어교육 다전공 50학점. 이것이 교원자격 전공 요건이고, 전필 21학점·기본이수 7과목 21학점·교과교육 3과목 8학점은 이 50 안에 들어간다. 따로 더하지 않는다.</li>
          <li>교육학 기본이수 7과목, 21학점. 영어 기본이수 7과목, 21학점.</li>
          <li>교과교육은 교육학과 영어가 각각 3과목.</li>
          <li>교직이론 12학점(6과목), 교직소양 6학점, 교육실습 영역 4학점. 합계 22학점.</li>
          <li>원어강의. 영어교육은 26-2 영어작문. 교육공학은 세칙 제2조의2 제1항으로 면제이고, 미래사회와교육은 27-1에 자발적으로 듣는다.</li>
          <li>비교과: 적·인성 2회 중 1회, 응급처치 0회, 성인지 4회 중 1회, 교육봉사 30시간 중 20시간.</li>
          <li>전공 평균 75/100점, 교직 평균 80/100점. 100점 환산은 가정이다.</li>
          <li>정규학기 기본 상한은 19학점이다. 직전 재학학기 15학점 이상, 평점 3.7 이상이면 추가학점으로 22학점까지다. 26-1은 19학점, 평점 4.00이라 26-2의 22학점이 가능하다.</li>
        </ul>
      </section>

      <section className="mt-8">
        <h3 className="text-lg font-semibold">26-1 성적</h3>
        <p className="mt-3 leading-7">
          교육공학 A, 교육과컴퓨터어플리케이션 A+, 평생교육론 A+, 평생교육방법론 B+, 영어교육학입문 B+,
          교육학개론 A+, 학교폭력예방및학생의이해 B+. 4.5 만점 환산은 4.00이다.
        </p>
        <h3 className="mt-6 text-lg font-semibold">26-2 수강</h3>
        <p className="mt-3 leading-7">
          교수-학습이론, 교육연구방법, 영어작문, 영어학개론, 영문학개론, 영어교재연구및지도법, 교육과정, 생활지도및상담.
          영어작문은 원어강의 분반이다.
        </p>
      </section>

      <section className="mt-8">
        <h3 className="text-lg font-semibold text-leaf">확인 완료</h3>
        <ol className="mt-3 space-y-4">
          {confirmedDecisions.map((item, index) => (
            <li key={item.title} className="rounded-2xl border border-[#cfe0d4] bg-moss/60 p-4">
              <p className="font-semibold">
                {index + 1}. {item.title}
              </p>
              <p className="mt-1 leading-7 text-stone-700">{item.body}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="mt-8">
        <h3 className="text-lg font-semibold">선수과목</h3>
        <p className="mt-3 leading-7">
          시트에 적힌 영어교육 선수만 경고한다. 화살표의 앞 과목을 모두 이전 학기에 두어야 한다. 같은 학기는 인정하지 않는다.
          교육공학 선수는 확인된 목록이 없다.
        </p>
        <ul className="mt-4 space-y-2">
          {prereqChains.map((chain) => (
            <li key={chain.join("-")} className="rounded-xl bg-sand px-4 py-3 leading-7">
              {chain.join(" → ")}
            </li>
          ))}
        </ul>
        <p className="mt-3 text-sm leading-6 text-stone-600">
          영어평가는 영어읽기쓰기지도법과 영어교육방법론이 둘 다 필요하다. 영어수업설계및실기3은 실기1과 실기2가 둘 다 필요하다.
          권장 계획은 27-1에 영어교육론·구문론·실기1, 27-2에 방법론·세미나·실기2, 28-1에 읽기쓰기지도법·실기3·교육실습, 28-2에 영어평가·논리및논술을 둔다.
          남은 교육공학 1학기 과목은 논리및논술·교육통계·미래사회와교육, 2학기 과목은 원격교육론·교수설계·교재연구및지도법이다.
          남은 교직소양은 특수교육학개론과 교직실무, 남은 교직이론 한 과목은 교육방법및교육공학이다.
          특수교육학개론, 교직실무, 교육방법및교육공학은 계절학기에 두었고 교육실습은 28-1이다. 27-2와 28-1은 추가학점으로 22학점까지 열어 교육공학 전공 50학점을 채운다.
        </p>
      </section>

      <section className="confirm-box mt-8">
        <h3>확인 필요</h3>
        <ul>
          {openQuestions.map((item) => (
            <li key={item.title}>
              <strong>{item.title}.</strong> {item.body}
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-8">
        <h3 className="text-lg font-semibold">출처</h3>
        <ul className="mt-3 space-y-3">
          {sources.map((source) => (
            <li key={source.href} className="leading-7">
              <a className="font-medium text-pine underline decoration-leaf/40 underline-offset-4" href={source.href}>
                {source.label}
              </a>
              <span className="text-stone-600"> — {source.note}</span>
            </li>
          ))}
        </ul>
      </section>
    </article>
  );
}
