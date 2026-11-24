<!-- 原创课件封面图形，用节点与连线表示学习资料中的树结构。 -->
<template>
  <div class="book-art" aria-hidden="true">
    <div class="book behind" />
    <div class="book front">
      <span>StudyDock</span>
      <svg viewBox="0 0 150 110">
        <g fill="none" stroke="#3d6252" stroke-width="3">
          <path d="M75 19 39 54m36-35 36 35m-72 0-22 33m22-33 22 33m50-33-22 33m22-33 22 33" />
        </g>
        <g stroke="#425d4b" stroke-width="2">
          <circle cx="75" cy="19" r="11" fill="#e8a37b" />
          <circle cx="39" cy="54" r="9" fill="#f4ddad" />
          <circle cx="111" cy="54" r="9" fill="#a0be9e" />
          <circle v-for="x in [17, 61, 89, 133]" :key="x" :cx="x" cy="87" r="7" fill="#e3ead8" />
        </g>
      </svg>
      <i />
      <i />
    </div>
  </div>
</template>
<style scoped>
.book-art {
  position: absolute;
  right: 4%;
  top: 12%;
  width: 31%;
  height: 82%;
  pointer-events: none;
  transform: rotate(8deg);
}
.book {
  position: absolute;
  width: 80%;
  height: 90%;
  border-radius: 3px 9px 9px 3px;
  box-shadow: 4px 6px 0 #102d2344;
}
.behind {
  background: repeating-linear-gradient(0deg, #d69b70 0 8px, #d09a73 9px 10px);
  transform: translate(18%, 8%) rotate(9deg);
  border-left: 8px solid #b7835e;
}
.front {
  background: #f2ecd5;
  border-left: 8px solid #c7d9bc;
  padding: 12% 8% 8%;
  display: grid;
  align-content: center;
  gap: 5%;
}
.front span {
  font:
    italic 600 clamp(0.7rem, 1.2vw, 1.2rem) Georgia,
    serif;
  letter-spacing: 0.05em;
  color: #355844;
}
.front svg {
  width: 100%;
}
.front i {
  background: #c4ccb4;
  height: 2px;
  width: 70%;
}
.front i:last-child {
  width: 45%;
}
@media (max-width: 400px) {
  .book-art {
    right: 2%;
    width: 26%;
  }
}
</style>
