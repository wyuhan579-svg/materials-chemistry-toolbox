"use strict";

const chemistryPage = document.querySelector("[data-course]");
const chemistryCourse = chemistryPage.dataset.course === "polymer" ? polymerCourse : inorganicCourse;
const chemistryNav = chemistryPage.querySelector(".chem-course-nav");
const chemistryChapter = document.getElementById("chem-chapter");
const chemistryHeading = document.getElementById("chem-heading");
const chemistryContent = document.getElementById("chem-content");
const chemistryDirectory = chemistryPage.querySelector(".chem-directory");
const currentChapterLabel = chemistryDirectory.querySelector("[data-chem-current]");
const narrowChemistry = matchMedia("(max-width:775px)");
chemistryDirectory.open = !narrowChemistry.matches;

const chemistryButtons = [];
const chemistryPanels = new Map();
let chemistryActive;

function chemSelectChapter(id) {
  if (id === chemistryActive) return;
  chemistryActive = id;
  const chapter = chemistryCourse.chapters[id];
  chemistryHeading.textContent = chapter.title;
  currentChapterLabel.textContent = chapter.title;
  chemistryChapter.hidden = false;
  chemistryButtons.forEach(button => button.setAttribute("aria-pressed", String(button.dataset.chapter === id)));
  chemistryPanels.forEach(entry => { entry.panel.hidden = true; });

  let active = chemistryPanels.get(id);
  if (active) {
    active.panel.hidden = false;
  } else {
    const panel = document.createElement("div");
    panel.dataset.lessonChapter = id;
    chemistryContent.append(panel);
    active = {panel, redraw:pcRenderTopic(panel, chapter, chemModels)};
    chemistryPanels.set(id, active);
  }
  active.redraw();
}

for (const [group, ids] of chemistryCourse.groups) {
  const section = document.createElement("div");
  const heading = document.createElement("h2");
  heading.textContent = group;
  const buttons = document.createElement("div");
  buttons.className = "pc-subnav";
  for (const id of ids) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = chemistryCourse.chapters[id].title;
    button.dataset.chapter = id;
    button.setAttribute("aria-controls", "chem-chapter");
    button.onclick = () => {
      chemSelectChapter(id);
      if (narrowChemistry.matches) chemistryDirectory.open = false;
      pcFocusAt(chemistryHeading);
    };
    chemistryButtons.push(button);
    buttons.append(button);
  }
  section.append(heading, buttons);
  chemistryNav.append(section);
}

const chemistrySources = chemistryPage.querySelector(".chem-course-sources ul");
chemistryCourse.sources.forEach(([title,url])=>{
  const link = document.createElement("a"), item = document.createElement("li");
  link.href = url;
  link.textContent = title;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  item.append(link);
  chemistrySources.append(item);
});
const initialChapter = new URLSearchParams(location.search).get("chapter");
chemSelectChapter(Object.hasOwn(chemistryCourse.chapters, initialChapter) ?
  initialChapter : chemistryCourse.groups[0][1][0]);
