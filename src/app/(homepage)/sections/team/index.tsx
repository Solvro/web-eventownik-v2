import { Star } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { FaGithub } from "react-icons/fa";

import { HighlightedMembers } from "./highlighted-members";
import { Member } from "./member";
import type { TeamMember } from "./team-member";

const team: TeamMember[] = [
  {
    name: "Amelia Sroczyńska",
    roles: ["Product Owner"],
    image:
      "https://cms.solvro.pl/assets/8b57e57a-e701-4d9a-88e5-c254e9299fee?key=member",
    url: "https://www.linkedin.com/in/amelia-sroczy%C5%84ska-bb26ba347/",
  },
  {
    name: "Roch Mykietów",
    roles: ["Backend Techlead"],
    image:
      "https://cms.solvro.pl/assets/02d03f03-4d1b-40b7-8891-fd6b2463cb23?key=member",
    url: "https://github.com/loudsheep",
  },

  {
    name: "Maciej Król",
    roles: ["Frontend Techlead"],
    image:
      "https://cms.solvro.pl/assets/dfa1ac3b-c112-43e3-9004-ced678d91903?key=member",
    url: "https://github.com/maciejkrol18",
  },
  {
    name: "Viktoriya Kazak",
    roles: ["Project Manager"],
    image:
      "https://cms.solvro.pl/assets/843908e0-50c3-4618-ad9e-cdba9cd288af?key=member",
    url: "https://github.com/ViktoriyaKazak",
  },
  {
    name: "Kamil Ramocki",
    roles: ["Backend Developer", "Project Manager"],
    image: "/assets/landing/team/kamil-ramocki.jpg",
    url: "https://www.linkedin.com/in/kamil-ramocki",
  },
  {
    name: "Maciej Talarczyk",
    roles: ["UI/UX Designer"],
    image: "/assets/landing/team/maciej-talarczyk.jpg",
    url: "https://github.com/muclx",
  },
  {
    name: "Szymon Stępień",
    roles: ["Backend Techlead"],
    image:
      "https://cms.solvro.pl/assets/b9ac68b4-4f97-4cfa-a6f9-f24142050b35?key=member",
    url: "https://github.com/GOLDER303",
  },
  {
    name: "Dawid Błaszczyk",
    roles: ["Frontend Developer", "Backend Developer"],
    image:
      "https://cms.solvro.pl/assets/70f2adcd-d1ba-4b4c-8eda-63d0b03ebfbd?key=member",
    url: "https://github.com/Skiperpol",
  },
  {
    name: "Marek Kocik",
    roles: ["Backend Developer"],
    image: "/assets/landing/team/marek-kocik.jpg",
    url: "https://github.com/huskyybtw",
  },
  {
    name: "Przemysław Bilski",
    roles: ["Backend Developer"],
    image:
      "https://cms.solvro.pl/assets/61d09895-a511-478c-aa5a-b144fa0d1278?key=member",
    url: "https://github.com/pb3dpb3d",
  },
  {
    name: "Piotr Hirkyj",
    roles: ["Backend Developer"],
    image:
      "https://cms.solvro.pl/assets/fd7080a2-801d-40a9-9c65-f7fdfcfcd711?key=member",
    url: "https://github.com/ibtyog",
  },
  {
    name: "Hanna Bielecka",
    roles: ["Backend Developer"],
    image:
      "https://cms.solvro.pl/assets/8f024268-4fd2-4e0c-811a-1ae8d83821f9?key=member",
    url: "https://github.com/293421-spec",
  },
  {
    name: "Iga Posturzyńska",
    roles: ["Backend Developer"],
    image:
      "https://cms.solvro.pl/assets/9bd527fd-18a3-4562-8651-e96376462089?key=member",
    url: "https://github.com/ixgvah",
  },
  {
    name: "Magdalena Charandziuk",
    roles: ["UI/UX Designer"],
    image:
      "https://cms.solvro.pl/assets/226b3771-5780-44ac-a0a3-437601aa62db?key=member",
    url: "https://github.com/mddchh",
  },
  {
    name: "Wincenty Wensker",
    roles: ["UI/UX Designer"],
    image: "/assets/landing/team/wincenty-wensker.jpg",
    url: "https://github.com/Kitkacy",
  },
  {
    name: "Dawid Linek",
    roles: ["Opiekun Projektu"],
    image:
      "https://cms.solvro.pl/assets/77255d90-0ec0-4219-9c81-707cc50babc4?key=member",
    url: "https://github.com/dawidlinek",
  },
  {
    name: "Kamil Kajta",
    roles: ["Backend Developer"],
    image:
      "https://cms.solvro.pl/assets/e1a5ac2b-c6c1-45e0-a05a-4c66b3777de8?key=member",
    url: "https://github.com/Kajta134",
  },
  {
    name: "Bohdan Koshkin",
    roles: ["Frontend Developer"],
    image:
      "https://cms.solvro.pl/assets/d2f4b96c-0914-473c-81cd-a13e78d0ec78?key=member",
    url: "https://github.com/ShadowCatP",
  },
  {
    name: "Jakub Lisowski",
    roles: ["Backend Developer"],
    image:
      "https://cms.solvro.pl/assets/d768bad2-a54a-484c-b1bd-4a49af80bfc4?key=member",
    url: "https://github.com/Liseu1",
  },
  {
    name: "Krystian Śliwiński",
    roles: ["Backend Developer"],
    image:
      "https://cms.solvro.pl/assets/da35db75-1eae-478d-b7ad-6f910df12e76?key=member",
    url: "https://github.com/Infor-Tech",
  },
  {
    name: "Bohdan Moshenets",
    roles: ["Frontend Developer"],
    image:
      "https://cms.solvro.pl/assets/558ac82a-d274-4742-9cbb-855338839557?key=member",
    url: "https://github.com/moshenetsb",
  },
  {
    name: "Maksym Tarasiuk",
    roles: ["Frontend Developer"],
    image:
      "https://cms.solvro.pl/assets/051abe8c-ad37-4696-8844-ef7538ed94c7?key=member",
    url: "https://github.com/maks1u",
  },
  {
    name: "Karol Kosmala",
    roles: ["Backend Developer"],
    image: "https://avatars.githubusercontent.com/u/184450490?v=4",
    url: "https://github.com/K0smalka",
  },
  {
    name: "Bartosz Gotowski",
    roles: ["Frontend Techlead"],
    image:
      "https://cms.solvro.pl/assets/9d659db2-a12d-400e-9b45-87a89065a415?key=member",
    url: "https://github.com/rei-x",
  },
  {
    name: "Antoni Czaplicki",
    roles: ["Frontend Developer"],
    image:
      "https://cms.solvro.pl/assets/e1424e35-9130-486b-9a5d-49771b6ea6eb?key=member",
    url: "https://github.com/Antoni-Czaplicki",
  },
  {
    name: "Wojciech Kosmalski",
    roles: ["Frontend Developer"],
    image:
      "https://cms.solvro.pl/assets/225054ff-ac23-4e35-ae8e-455883fd1cf7?key=member",
    url: "https://github.com/chewmanji",
  },
  {
    name: "Maciej Malinowski",
    roles: ["Frontend Developer"],
    image:
      "https://cms.solvro.pl/assets/2508e1ff-596d-4bd1-bba9-6575f08ab8ce?key=member",
    url: "https://github.com/mejsiejdev",
  },
  {
    name: "Szymon Szymczewski",
    roles: ["Frontend Developer"],
    image:
      "https://cms.solvro.pl/assets/a172cf47-33cb-481a-ad3f-118363286b5c?key=member",
    url: "https://github.com/Szymczek",
  },
  {
    name: "Tymon Jędryczka",
    roles: ["Frontend Developer"],
    image:
      "https://cms.solvro.pl/assets/407e5e94-3714-4082-90c6-3fc352aef796?key=member",
    url: "https://github.com/jedryczkatymon",
  },
  {
    name: "Patryk Kuzdrowski",
    roles: ["Frontend Developer"],
    image: "https://avatars.githubusercontent.com/u/81564272?v=4",
    url: "https://github.com/Kuzdra24",
  },
  {
    name: "Stanisław Synowiec",
    roles: ["Frontend Developer"],
    image:
      "https://cms.solvro.pl/assets/ee3933b2-eccb-4585-bcc3-cd2f41708069?key=member",
    url: "https://github.com/ssynowiec",
  },
  {
    name: "Nadia Gill",
    roles: ["Frontend Developer"],
    image:
      "https://cms.solvro.pl/assets/9c172769-611c-45e3-bc2e-08fb1c32d771?key=member",
    url: "https://github.com/robuspospolitus",
  },
  {
    name: "Marvin Ruciński",
    roles: ["QA"],
    image:
      "https://cms.solvro.pl/assets/e2782462-f9b7-41a1-b10b-3c2eb6439e54?key=member",
    url: "https://github.com/MarvinRucinski",
  },
  {
    name: "Marcin Blicharski",
    roles: ["UI/UX Designer"],
    image:
      "https://cms.solvro.pl/assets/a1feda99-2541-40d9-9689-36ea06cf99c7?key=member",
    url: "https://github.com/MBlich",
  },
  {
    name: "Hanna Kuczyńska",
    roles: ["QA"],
    image:
      "https://cms.solvro.pl/assets/24f9abf8-9769-486e-b4f3-f73f0fea2182?key=member",
    url: "https://github.com/hankucz",
  },
  {
    name: "Karol Koenig",
    roles: ["Devops Engineer"],
    image:
      "https://cms.solvro.pl/assets/87990588-6444-48b3-8b87-6b3a8483ba19?key=member",
    url: "https://github.com/kaykoe",
  },
  {
    name: "Bartek Płochocki",
    roles: ["Devops Engineer"],
    image: "/assets/landing/team/bartek-plochocki.jpg",
    url: "https://github.com/Bartkooo",
  },
  {
    name: "Jeremiasz Lizak",
    roles: ["Devops Engineer"],
    image: "/assets/landing/team/jeremiasz-lizak.jpg",
    url: "https://github.com/JLizak",
  },
  {
    name: "Paweł Łoćwin",
    roles: ["Devops Engineer"],
    image:
      "https://cms.solvro.pl/assets/11379c05-405e-4256-af95-6c41288c17c7?key=member",
    url: "https://github.com/baguetedev",
  },
  {
    name: "Daria Totoszko",
    roles: ["Marketing Coordinator"],
    image: "/assets/landing/team/daria-totoszko.jpg",
    url: "https://github.com/DariaTotoszko",
  },
  {
    name: "Bartłomiej Klimek",
    roles: ["Frontend Developer"],
    image: "/assets/landing/team/bartlomiej-klimek.jpg",
    url: "https://github.com/Qnsay0",
  },
  {
    name: "Oliwia Wolińska",
    roles: ["Backend Developer"],
    url: "https://github.com/niliby",
  },
  {
    name: "Antek Pszenica",
    roles: ["Backend Developer"],
    url: "https://github.com/tosiek47",
  },
  {
    name: "Miron Wojewoda",
    roles: ["Backend Developer"],
    url: "https://github.com/MajR0N",
  },
  {
    name: "Kacper Lebiedziński",
    roles: ["Frontend Developer", "Backend Developer"],
    image: "/assets/landing/team/kacper-lebiedziński.png",
    url: "https://github.com/KLTPL",
  },
  {
    name: "Sviatoslav Senchuk",
    roles: ["Backend Developer"],
    url: "https://github.com/juliphy",
  },
  {
    name: "Mikołaj Michalak",
    roles: ["Frontend Developer"],
    image: "/assets/landing/team/mikolaj-michalak.jpg",
    url: "https://github.com/Majkan1",
  },
  {
    name: "Marzena Rykała",
    roles: ["UI/UX Designer"],
    url: "https://linktr.ee/mrykala14",
  },
  {
    name: "Mateusz Ojewski",
    roles: ["Backend Developer"],
    image: "/assets/landing/team/mateusz-ojewski.jpg",
    url: "https://github.com/mojewski",
  },
];

const GITHUB_REPOSITORY_API_URL =
  "https://api.github.com/repos/Solvro/web-eventownik-v2";

/**
 * Star count is purely decorative, so GitHub API failures (rate limits,
 * 5xx HTML error pages, network errors) must never break homepage rendering.
 */
async function getStargazersCount(): Promise<number | null> {
  try {
    const response = await fetch(GITHUB_REPOSITORY_API_URL, {
      headers: { Accept: "application/vnd.github+json" },
      signal: AbortSignal.timeout(3000),
      next: { revalidate: 3600 },
    });
    if (!response.ok) {
      return null;
    }
    const data = (await response.json()) as { stargazers_count?: unknown };
    return typeof data.stargazers_count === "number"
      ? data.stargazers_count
      : null;
  } catch {
    return null;
  }
}

export async function Team() {
  const t = await getTranslations("Homepage");

  const stargazersCount = await getStargazersCount();

  return (
    <section
      id="team"
      className="border-input container mb-16 flex flex-col items-center gap-8 rounded-b-4xl border-x border-b border-dashed bg-radial from-[#366CC8]/50 to-transparent px-8 pt-20 pb-12 max-sm:overflow-hidden sm:gap-24 sm:pb-20"
    >
      <div className="flex flex-col items-center gap-8">
        <p className="w-min rounded-full border border-[#6583C8] px-5 py-2 text-xl font-medium whitespace-nowrap text-[#6583C8]">
          Solvro Team
        </p>
        <p className="text-center text-3xl font-medium">
          {t.rich("teamIntroDescription", {
            span: (chunks) => <span className="text-[#6583C8]">{chunks}</span>,
            br: () => <br />,
            count: team.length,
          })}
        </p>
      </div>
      <div className="flex flex-col items-center gap-16 lg:gap-32">
        <HighlightedMembers team={team.slice(0, 5)} />
        <div className="flex flex-row flex-wrap items-center justify-center -space-x-4 gap-y-2">
          {team.slice(5).map((member) => (
            <Member key={member.name} member={member} />
          ))}
        </div>
      </div>
      <div className="flex flex-col items-center gap-12">
        <p className="text-center text-lg font-medium sm:text-2xl">
          {t("githubStarMotivation")}
        </p>
        <a
          href="https://github.com/solvro/web-eventownik-v2"
          target="_blank"
          className="test-base flex flex-row items-center gap-4 rounded-full border-2 bg-transparent px-6 py-4 transition hover:bg-[#3672FD]/30 sm:text-xl"
          rel="noreferrer noopener"
        >
          <FaGithub size={20} />
          <p className="font-medium whitespace-nowrap">{t("giveUsAStar")}</p>
          {stargazersCount === null ? null : (
            <div className="flex flex-row items-center gap-1">
              <Star fill="#3672FD" strokeWidth={0} size={20} />
              <p className="font-medium">{stargazersCount}</p>
            </div>
          )}
        </a>
      </div>
    </section>
  );
}
