"use strict";

const practiceKey = new URLSearchParams(location.search).get("lab");
const practicePage = Object.hasOwn(practiceLabs, practiceKey) ? practiceLabs[practiceKey] : practiceLabs.xrd;
document.title = practicePage.title + " · 材料化学工具箱";
pWrite("practice-title", practicePage.title);
const practiceBack = pId("practice-back");
practiceBack.href = "index.html#" + practicePage.parent;
practiceBack.textContent = "‹ " + {testing:"材料分析与测试",materials:"材料科学与基础",physchem:"物理化学"}[practicePage.parent];
pId("practice-lab").innerHTML = practicePage.markup;
practicePage.mount();
