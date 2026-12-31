(function () {
  "use strict";

  var KEY = "mido-course-progress-v1";

  /* كل تسك = تشيك بوينت، وكل يوم = تشيك بوينت زيادة */
  var taskList = [];
  COURSE.days.forEach(function (day) {
    day.tasks.forEach(function (task, i) {
      task.id = day.id + "-t" + (i + 1);
      taskList.push(task);
    });
    day.checkpointId = day.id + "-cp";
  });
  var totalCheckpoints = taskList.length + COURSE.days.length;

  var done = {};

  /* ---------- storage ---------- */
  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (!raw) return;
      var parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.done)) return;
      parsed.done.forEach(function (id) { done[id] = true; });
      sanitize();
    } catch (e) {
      done = {};
    }
  }

  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify({
        v: 1,
        updated: new Date().toISOString(),
        done: Object.keys(done)
      }));
      return true;
    } catch (e) {
      note("المتصفح مش سامح بالحفظ، فالتقدم مش هيتسجل.");
      return false;
    }
  }

  /* يمنع حالات مستحيلة: تشيك بوينت يوم من غير كل تسكاته */
  function sanitize() {
    COURSE.days.forEach(function (day) {
      var allDone = day.tasks.every(function (t) { return done[t.id]; });
      if (!allDone) delete done[day.checkpointId];
    });
    COURSE.days.forEach(function (day, i) {
      if (i === 0) return;
      var prev = COURSE.days[i - 1];
      if (!done[prev.checkpointId]) {
        day.tasks.forEach(function (t) { delete done[t.id]; });
        delete done[day.checkpointId];
      }
    });
  }

  var noteTimer = null;
  function note(text) {
    var el = document.getElementById("railNote");
    if (!el) return;
    el.textContent = text;
    if (noteTimer) clearTimeout(noteTimer);
    noteTimer = setTimeout(function () {
      el.textContent = "التقدم بيتحفظ على الجهاز اللي بتفتح منه.";
    }, 3000);
  }

  /* ---------- helpers ---------- */
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  /* ---------- build ---------- */
  function buildHead() {
    document.getElementById("courseTitle").textContent = COURSE.title;
    document.getElementById("courseSub").textContent = COURSE.subtitle;
    document.getElementById("courseKicker").textContent = COURSE.kicker;
    document.getElementById("courseLead").textContent = COURSE.lead;
    document.title = COURSE.title + " — " + COURSE.subtitle;

    var stats = document.getElementById("stats");
    COURSE.goals.forEach(function (g) {
      var li = document.createElement("li");
      var b = el("b", null, g.value);
      if (g.ltr) b.setAttribute("dir", "ltr");
      li.appendChild(b);
      li.appendChild(el("span", null, g.label));
      stats.appendChild(li);
    });
  }

  function buildRules() {
    var list = document.getElementById("rules");
    COURSE.rules.forEach(function (rule) {
      list.appendChild(el("li", null, rule));
    });
  }

  function buildSchedule() {
    var body = document.getElementById("schedBody");
    COURSE.schedule.forEach(function (row) {
      var tr = document.createElement("tr");
      var time = el("td", "sched-time", row.time);
      time.setAttribute("dir", "ltr");
      tr.appendChild(time);
      tr.appendChild(el("td", null, row.what));
      body.appendChild(tr);
    });
  }

  function buildSkills() {
    var list = document.getElementById("skills");
    COURSE.skills.forEach(function (skill) {
      list.appendChild(el("li", null, skill));
    });
    document.getElementById("skillsNote").textContent = COURSE.skillsNote;
  }

  function buildTask(day, task) {
    var card = el("article", "task");
    card.setAttribute("data-id", task.id);

    var head = el("div", "task-head");
    var input = document.createElement("input");
    input.type = "checkbox";
    input.className = "task-check";
    input.id = "chk-" + task.id;
    input.setAttribute("aria-label", "تشيك بوينت: " + task.title);

    var label = el("label", "task-label");
    label.setAttribute("for", input.id);
    label.appendChild(el("span", "tag", task.tag));
    label.appendChild(el("span", "task-title", task.title));

    head.appendChild(input);
    head.appendChild(label);
    card.appendChild(head);

    var dl = el("dl", "facts");
    dl.appendChild(fact("الهدف", task.goal));
    dl.appendChild(fact("المخرج", task.deliverable));
    dl.appendChild(fact("معيار القبول", task.accept));
    card.appendChild(dl);

    input.addEventListener("change", function () {
      setTask(day, task.id, input.checked);
    });

    card.addEventListener("click", function (e) {
      if (e.target.closest("input, label")) return;
      if (card.classList.contains("disabled")) return;
      setTask(day, task.id, !done[task.id]);
    });

    return card;
  }

  function fact(term, value) {
    var row = el("div", "fact");
    row.appendChild(el("dt", null, term));
    row.appendChild(el("dd", null, value));
    return row;
  }

  function buildCheckpoint(day) {
    var wrap = el("article", "checkpoint");
    wrap.setAttribute("data-cp", day.checkpointId);

    var input = document.createElement("input");
    input.type = "checkbox";
    input.className = "task-check cp-check";
    input.id = "chk-" + day.checkpointId;

    var label = el("label", "cp-label");
    label.setAttribute("for", input.id);
    label.appendChild(el("span", "cp-tag", "تشيك بوينت اليوم"));
    label.appendChild(el("span", "cp-text", "كل تسكات اليوم تمام — " + day.title));

    wrap.appendChild(input);
    wrap.appendChild(label);

    var state = el("p", "cp-state", "");
    wrap.appendChild(state);

    input.addEventListener("change", function () {
      setCheckpoint(day, input.checked);
    });

    return wrap;
  }

  function buildDay(day, index) {
    var section = el("section", "day");
    section.id = day.id;
    section.setAttribute("data-day", day.id);

    var head = el("header", "day-head");
    head.appendChild(el("span", "day-num", String(index + 1)));

    var text = el("div", "day-head-text");
    text.appendChild(el("h2", null, day.title));
    text.appendChild(el("p", "focus", day.focus));
    head.appendChild(text);

    var count = el("span", "day-count", "");
    count.id = "count-" + day.id;
    head.appendChild(count);
    section.appendChild(head);

    var lock = el("p", "lock-note", "");
    lock.id = "lock-" + day.id;
    section.appendChild(lock);

    var list = el("div", "tasks");
    day.tasks.forEach(function (task) {
      list.appendChild(buildTask(day, task));
    });
    list.appendChild(buildCheckpoint(day));
    section.appendChild(list);

    return section;
  }

  function render() {
    buildHead();
    buildRules();
    buildSchedule();
    buildSkills();
    var root = document.getElementById("days");
    COURSE.days.forEach(function (day, i) {
      root.appendChild(buildDay(day, i));
    });
  }

  /* ---------- state ---------- */
  function setTask(day, id, value) {
    if (value) done[id] = true; else delete done[id];
    if (!value) delete done[day.checkpointId];
    save();
    paint();
    note(value ? "التسك اتعلّم. لو اليوم كمل، علّم تشيك بوينت اليوم." : "اتشال التشيك بوينت.");
  }

  function setCheckpoint(day, value) {
    if (value) {
      var allDone = day.tasks.every(function (t) { return done[t.id]; });
      if (!allDone) {
        paint();
        note("لسه فيه تسكات في اليوم ما اتعلمتش.");
        return;
      }
      done[day.checkpointId] = true;
    } else {
      delete done[day.checkpointId];
    }
    save();
    paint();
    note(value ? "تشيك بوينت اليوم اتحفظ. اليوم اللي بعده اتفتح." : "اتشال تشيك بوينت اليوم.");
  }

  function dayLocked(index) {
    if (index === 0) return false;
    var prev = COURSE.days[index - 1];
    return !done[prev.checkpointId];
  }

  function paint() {
    var doneCount = 0;

    COURSE.days.forEach(function (day, i) {
      var locked = dayLocked(i);
      var section = document.getElementById(day.id);
      if (section) section.classList.toggle("locked", locked);

      var lockEl = document.getElementById("lock-" + day.id);
      if (lockEl) {
        lockEl.textContent = locked
          ? "مقفول لحد ما تشيك بوينت اليوم اللي قبله يتعلّم."
          : "";
        lockEl.hidden = !locked;
      }

      var dayDone = 0;
      day.tasks.forEach(function (task) {
        var checked = !!done[task.id];
        if (checked) { dayDone++; doneCount++; }
        var input = document.getElementById("chk-" + task.id);
        var card = document.querySelector('.task[data-id="' + task.id + '"]');
        if (input) { input.checked = checked; input.disabled = locked; }
        if (card) {
          card.classList.toggle("done", checked);
          card.classList.toggle("disabled", locked);
        }
      });

      var allDone = dayDone === day.tasks.length;
      var cpInput = document.getElementById("chk-" + day.checkpointId);
      var cpWrap = document.querySelector('.checkpoint[data-cp="' + day.checkpointId + '"]');
      var cpState = cpWrap ? cpWrap.querySelector(".cp-state") : null;
      if (cpInput) {
        cpInput.checked = !!done[day.checkpointId];
        cpInput.disabled = locked || !allDone;
      }
      if (cpWrap) {
        cpWrap.classList.toggle("done", !!done[day.checkpointId]);
        cpWrap.classList.toggle("waiting", allDone && !done[day.checkpointId]);
        cpWrap.classList.toggle("locked", locked);
      }
      if (cpState) {
        cpState.textContent = done[day.checkpointId]
          ? "اتعلّم."
          : (allDone ? "جاهز للتعلّم." : "بيتفتح لما كل تسكات اليوم تتعلّم.");
      }
      if (done[day.checkpointId]) doneCount++;

      var badge = document.getElementById("count-" + day.id);
      if (badge) {
        badge.textContent = dayDone + " من " + day.tasks.length;
        badge.classList.toggle("done", allDone);
      }
    });

    var pct = Math.round((doneCount / totalCheckpoints) * 100);
    document.getElementById("overallPct").textContent = pct + "%";
    document.getElementById("overallBar").style.width = pct + "%";
    document.getElementById("cpCount").textContent = doneCount + " من " + totalCheckpoints + " تشيك بوينت";
  }

  /* ---------- reset ---------- */
  document.getElementById("reset").addEventListener("click", function () {
    if (!Object.keys(done).length) { note("مفيش تقدم متسجّل أصلاً."); return; }
    if (!window.confirm("هيتشال كل التقدم المسجّل على الجهاز ده. متأكد؟")) return;
    done = {};
    try { localStorage.removeItem(KEY); } catch (e) {}
    paint();
    note("اتصفّر التقدم.");
  });

  /* ---------- boot ---------- */
  render();
  load();
  paint();
})();
