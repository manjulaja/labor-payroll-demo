(() => {
  const STORAGE_KEY = "laborPayrollDemo.v1";

  const rateTypes = {
    1: "Daily Rate",
    2: "Hourly Rate",
    0: "Monthly Salary",
  };

  const defaultState = () => ({
    employees: [
      { id: "e1", number: "E001", name: "Kamal Perera", category: "Laborer", status: "Active", mobile: "0771234567" },
      { id: "e2", number: "E002", name: "Nimal Silva", category: "Skilled Laborer", status: "Active", mobile: "0719876543" },
      { id: "e3", number: "E003", name: "Sunil Fernando", category: "Laborer", status: "Active", mobile: "0755551212" },
    ],
    rates: [
      { id: "r1", code: "DAILY-3500", name: "Daily Laborer 3500", type: 1, base: 3500, ot: 500 },
      { id: "r2", code: "HRLY-600", name: "Hourly Skilled 600", type: 2, base: 600, ot: 900 },
      { id: "r3", code: "MONTHLY-120K", name: "Monthly Supervisor 120000", type: 0, base: 120000, ot: 750 },
    ],
    projects: [
      { id: "p1", code: "PRJ-CMB-01", name: "Colombo Site A", location: "Colombo" },
      { id: "p2", code: "PRJ-KDY-01", name: "Kandy Road Works", location: "Kandy" },
    ],
    assignments: [
      { id: "a1", projectId: "p1", employeeId: "e1", rateId: "r1", start: "2026-01-15", status: "Active" },
      { id: "a2", projectId: "p1", employeeId: "e3", rateId: "r1", start: "2026-02-01", status: "Active" },
      { id: "a3", projectId: "p2", employeeId: "e2", rateId: "r2", start: "2026-03-01", status: "Active" },
    ],
    attendance: [],
  });

  let state = loadState();
  let selectedProjectId = null;
  let modalMode = null;
  let lastPrintLines = [];

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : defaultState();
    } catch {
      return defaultState();
    }
  }

  function saveState() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }

  function uid(prefix) {
    return `${prefix}_${Math.random().toString(36).slice(2, 9)}`;
  }

  function today() {
    return new Date().toISOString().slice(0, 10);
  }

  function monthStart() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01`;
  }

  function $(id) {
    return document.getElementById(id);
  }

  function show(el) {
    el.classList.remove("hidden");
  }

  function hide(el) {
    el.classList.add("hidden");
  }

  // Auth
  $("btn-login").onclick = () => {
    const user = $("login-user").value.trim();
    const pass = $("login-pass").value;
    if (user === "admin" && pass === "Admin@12345") {
      hide($("login-view"));
      show($("app-view"));
      initDates();
      renderAll();
    } else {
      alert("Invalid login. Use admin / Admin@12345");
    }
  };

  $("btn-logout").onclick = () => {
    hide($("app-view"));
    show($("login-view"));
  };

  // Navigation
  document.querySelectorAll(".nav-btn").forEach((btn) => {
    btn.onclick = () => {
      document.querySelectorAll(".nav-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      const page = btn.dataset.page;
      document.querySelectorAll(".page").forEach((p) => hide(p));
      show($(`page-${page}`));
      $("page-title").textContent = btn.textContent;
      if (page === "attendance") renderAttendanceForm();
      if (page === "pay" || page === "salary-print") fillLocations();
    };
  });

  function initDates() {
    ["att-date", "pay-to", "print-to"].forEach((id) => ($(id).value = today()));
    ["pay-from", "print-from"].forEach((id) => ($(id).value = monthStart()));
    $("assign-start").value = today();
  }

  function renderAll() {
    renderDashboard();
    renderEmployees();
    renderProjects();
    renderRates();
    fillProjectSelects();
    fillLocations();
  }

  function renderDashboard() {
    $("stat-employees").textContent = state.employees.filter((e) => e.status === "Active").length;
    $("stat-projects").textContent = state.projects.length;
    $("stat-locations").textContent = new Set(state.projects.map((p) => p.location)).size;
    $("stat-attendance").textContent = state.attendance.length;
  }

  function renderEmployees() {
    $("employee-tbody").innerHTML = state.employees
      .map(
        (e) =>
          `<tr><td>${e.number}</td><td>${e.name}</td><td>${e.category}</td><td>${e.status}</td><td>${e.mobile || "-"}</td></tr>`,
      )
      .join("");
  }

  function renderProjects() {
    $("project-tbody").innerHTML = state.projects
      .map((p) => {
        const count = state.assignments.filter((a) => a.projectId === p.id && a.status === "Active").length;
        return `<tr>
          <td>${p.code}</td><td>${p.name}</td><td><strong>${p.location}</strong></td><td>${count}</td>
          <td><button class="btn" data-open-assign="${p.id}">Assign Laborer</button></td>
        </tr>`;
      })
      .join("");

    document.querySelectorAll("[data-open-assign]").forEach((btn) => {
      btn.onclick = () => openAssign(btn.dataset.openAssign);
    });
  }

  function openAssign(projectId) {
    selectedProjectId = projectId;
    const project = state.projects.find((p) => p.id === projectId);
    show($("assign-box"));
    $("assign-title").textContent = `Assign Laborer → ${project.name} (${project.location})`;
    $("assign-employee").innerHTML = state.employees
      .map((e) => `<option value="${e.id}">${e.number} - ${e.name}</option>`)
      .join("");
    $("assign-rate").innerHTML = state.rates
      .map((r) => `<option value="${r.id}">${r.code} — ${r.base}</option>`)
      .join("");
    renderAssignments();
  }

  function renderAssignments() {
    const rows = state.assignments.filter((a) => a.projectId === selectedProjectId);
    $("assignment-tbody").innerHTML = rows
      .map((a) => {
        const e = state.employees.find((x) => x.id === a.employeeId);
        const r = state.rates.find((x) => x.id === a.rateId);
        return `<tr><td>${e?.number || ""}</td><td>${e?.name || ""}</td><td>${r?.code || ""}</td><td>${a.start}</td><td>${a.status}</td></tr>`;
      })
      .join("");
  }

  $("btn-assign-save").onclick = () => {
    if (!selectedProjectId) return;
    const employeeId = $("assign-employee").value;
    const overlap = state.assignments.some(
      (a) => a.employeeId === employeeId && a.status === "Active" && a.projectId !== selectedProjectId,
    );
    if (overlap && !confirm("Laborer already assigned elsewhere. Assign anyway for demo?")) return;

    state.assignments.push({
      id: uid("a"),
      projectId: selectedProjectId,
      employeeId,
      rateId: $("assign-rate").value,
      start: $("assign-start").value || today(),
      status: "Active",
    });
    saveState();
    renderProjects();
    renderAssignments();
    renderDashboard();
    alert("Laborer assigned to project location.");
  };

  function renderRates() {
    $("rate-tbody").innerHTML = state.rates
      .map(
        (r) =>
          `<tr><td>${r.code}</td><td>${r.name}</td><td>${rateTypes[r.type] || r.type}</td><td>${r.base.toLocaleString()}</td><td>${r.ot.toLocaleString()}</td></tr>`,
      )
      .join("");
  }

  function fillProjectSelects() {
    $("att-project").innerHTML = state.projects
      .map((p) => `<option value="${p.id}">${p.code} — ${p.location}</option>`)
      .join("");
  }

  function fillLocations() {
    const locations = [...new Set(state.projects.map((p) => p.location))];
    const opts = locations.map((l) => `<option value="${l}">${l}</option>`).join("");
    $("pay-location").innerHTML = `<option value="">All</option>${opts}`;
    $("print-location").innerHTML = opts;
  }

  function renderAttendanceForm() {
    const projectId = $("att-project").value;
    const date = $("att-date").value || today();
    const assigned = state.assignments.filter((a) => a.projectId === projectId && a.status === "Active");
    $("att-tbody").innerHTML = assigned
      .map((a) => {
        const e = state.employees.find((x) => x.id === a.employeeId);
        const existing = state.attendance.find(
          (x) => x.projectId === projectId && x.employeeId === a.employeeId && x.date === date,
        );
        const status = existing?.status ?? "Present";
        const hours = existing?.hours ?? 8;
        const ot = existing?.ot ?? 0;
        return `<tr data-emp="${a.employeeId}">
          <td>${e.number}</td><td>${e.name}</td>
          <td>
            <select class="att-status">
              ${["Present", "Absent", "Half Day", "Paid Leave"].map((s) => `<option ${s === status ? "selected" : ""}>${s}</option>`).join("")}
            </select>
          </td>
          <td><input type="number" class="att-hours" min="0" max="24" step="0.5" value="${hours}" /></td>
          <td><input type="number" class="att-ot" min="0" max="24" step="0.5" value="${ot}" /></td>
        </tr>`;
      })
      .join("");
  }

  $("att-project").onchange = renderAttendanceForm;
  $("att-date").onchange = renderAttendanceForm;

  $("btn-save-attendance").onclick = () => {
    const projectId = $("att-project").value;
    const date = $("att-date").value;
    if (!projectId || !date) return alert("Select project and date");

    [...$("att-tbody").querySelectorAll("tr")].forEach((tr) => {
      const employeeId = tr.dataset.emp;
      const status = tr.querySelector(".att-status").value;
      let hours = Number(tr.querySelector(".att-hours").value || 0);
      let ot = Number(tr.querySelector(".att-ot").value || 0);
      if (status === "Absent") {
        hours = 0;
        ot = 0;
      }
      if (status === "Half Day" && hours <= 0) hours = 4;

      const idx = state.attendance.findIndex(
        (x) => x.projectId === projectId && x.employeeId === employeeId && x.date === date,
      );
      const row = { projectId, employeeId, date, status, hours, ot };
      if (idx >= 0) state.attendance[idx] = row;
      else state.attendance.push(row);
    });

    saveState();
    renderDashboard();
    alert("Attendance saved.");
  };

  function calculatePay(from, to, location) {
    const lines = [];
    const rows = state.attendance.filter((a) => a.date >= from && a.date <= to);

    const groups = {};
    rows.forEach((a) => {
      const project = state.projects.find((p) => p.id === a.projectId);
      if (!project) return;
      if (location && project.location !== location) return;
      const key = `${a.employeeId}|${a.projectId}`;
      if (!groups[key]) groups[key] = [];
      groups[key].push(a);
    });

    Object.entries(groups).forEach(([key, list]) => {
      const [employeeId, projectId] = key.split("|");
      const employee = state.employees.find((e) => e.id === employeeId);
      const project = state.projects.find((p) => p.id === projectId);
      const assignment = state.assignments.find(
        (a) => a.employeeId === employeeId && a.projectId === projectId && a.status === "Active",
      );
      const rate = state.rates.find((r) => r.id === assignment?.rateId) || state.rates[0];

      const presentDays = list.filter((x) => x.status === "Present" || x.status === "Paid Leave").length;
      const halfDays = list.filter((x) => x.status === "Half Day").length;
      const hours = list.reduce((s, x) => s + Number(x.hours || 0), 0);
      const otHours = list.reduce((s, x) => s + Number(x.ot || 0), 0);

      let basePay = 0;
      if (rate.type === 1) basePay = presentDays * rate.base + halfDays * rate.base * 0.5;
      else if (rate.type === 2) basePay = hours * rate.base;
      else basePay = (rate.base / 30) * (presentDays + halfDays * 0.5);

      const otPay = otHours * rate.ot;
      lines.push({
        employeeNumber: employee.number,
        employeeName: employee.name,
        projectCode: project.code,
        location: project.location,
        days: presentDays + halfDays,
        hours,
        otHours,
        basePay: round2(basePay),
        otPay: round2(otPay),
        grossPay: round2(basePay + otPay),
      });
    });

    return lines.sort((a, b) => a.employeeNumber.localeCompare(b.employeeNumber));
  }

  function round2(n) {
    return Math.round(n * 100) / 100;
  }

  $("btn-calculate").onclick = () => {
    const lines = calculatePay($("pay-from").value, $("pay-to").value, $("pay-location").value || null);
    const total = lines.reduce((s, x) => s + x.grossPay, 0);
    const summary = $("pay-summary");
    show(summary);
    summary.innerHTML = `<div>TOTAL GROSS</div><div class="big">${total.toLocaleString(undefined, { minimumFractionDigits: 2 })}</div>`;
    $("pay-tbody").innerHTML = lines
      .map(
        (l) => `<tr>
        <td>${l.employeeNumber}</td><td>${l.employeeName}</td><td>${l.location}</td>
        <td>${l.days}</td><td>${l.otHours}</td>
        <td>${l.basePay.toLocaleString()}</td><td>${l.otPay.toLocaleString()}</td>
        <td><strong>${l.grossPay.toLocaleString()}</strong></td>
      </tr>`,
      )
      .join("");
  };

  $("btn-preview").onclick = () => {
    const location = $("print-location").value;
    const from = $("print-from").value;
    const to = $("print-to").value;
    const lines = calculatePay(from, to, location);
    lastPrintLines = lines;
    const total = lines.reduce((s, x) => s + x.grossPay, 0);
    const preview = $("print-preview");
    show(preview);
    $("print-meta").textContent = `Location: ${location} | Period: ${from} → ${to} | Employees: ${new Set(lines.map((l) => l.employeeNumber)).size}`;
    $("print-total").innerHTML = `<div>TOTAL AMOUNT (top of print/PDF)</div><div class="big">${total.toLocaleString(undefined, { minimumFractionDigits: 2 })}</div>`;
    $("print-tbody").innerHTML = lines
      .map(
        (l) => `<tr>
        <td>${l.employeeNumber}</td><td>${l.employeeName}</td><td>${l.projectCode}</td>
        <td>${l.days}</td><td>${l.hours}</td><td>${l.otHours}</td>
        <td>${l.basePay.toLocaleString()}</td><td>${l.otPay.toLocaleString()}</td>
        <td><strong>${l.grossPay.toLocaleString()}</strong></td>
      </tr>`,
      )
      .join("");
  };

  $("btn-print-pdf").onclick = () => {
    if (!$("print-preview") || $("print-preview").classList.contains("hidden")) {
      $("btn-preview").click();
    }
    if (!lastPrintLines.length) {
      alert("No salary lines for this location/period. Mark attendance first.");
      return;
    }
    window.print();
  };

  // Modals
  function openModal(title, fieldsHtml, onSave) {
    modalMode = onSave;
    $("modal-title").textContent = title;
    $("modal-body").innerHTML = fieldsHtml;
    show($("modal"));
  }

  $("modal-cancel").onclick = () => hide($("modal"));
  $("modal-save").onclick = () => {
    if (typeof modalMode === "function") modalMode();
  };

  $("btn-add-employee").onclick = () => {
    openModal(
      "Add Employee",
      `<div class="form-grid">
        <label>Emp #<input id="m-number" /></label>
        <label>Name<input id="m-name" /></label>
        <label>Category<input id="m-category" value="Laborer" /></label>
        <label>Mobile<input id="m-mobile" /></label>
      </div>`,
      () => {
        const number = $("m-number").value.trim();
        const name = $("m-name").value.trim();
        if (!number || !name) return alert("Emp # and Name required");
        state.employees.push({
          id: uid("e"),
          number,
          name,
          category: $("m-category").value.trim() || "Laborer",
          status: "Active",
          mobile: $("m-mobile").value.trim(),
        });
        saveState();
        hide($("modal"));
        renderEmployees();
        renderDashboard();
      },
    );
  };

  $("btn-add-project").onclick = () => {
    openModal(
      "Add Project",
      `<div class="form-grid">
        <label>Code<input id="m-code" /></label>
        <label>Name<input id="m-pname" /></label>
        <label>Location<input id="m-location" placeholder="Colombo / Kandy" /></label>
      </div>`,
      () => {
        const code = $("m-code").value.trim();
        const name = $("m-pname").value.trim();
        const location = $("m-location").value.trim();
        if (!code || !name || !location) return alert("Code, Name and Location required");
        state.projects.push({ id: uid("p"), code, name, location });
        saveState();
        hide($("modal"));
        renderProjects();
        fillProjectSelects();
        fillLocations();
        renderDashboard();
      },
    );
  };

  $("btn-add-rate").onclick = () => {
    openModal(
      "Add Rate Scheme",
      `<div class="form-grid">
        <label>Code<input id="m-rcode" /></label>
        <label>Name<input id="m-rname" /></label>
        <label>Type
          <select id="m-rtype">
            <option value="1">Daily Rate</option>
            <option value="2">Hourly Rate</option>
            <option value="0">Monthly Salary</option>
          </select>
        </label>
        <label>Base Rate<input id="m-rbase" type="number" value="3500" /></label>
        <label>OT Rate<input id="m-rot" type="number" value="500" /></label>
      </div>`,
      () => {
        const code = $("m-rcode").value.trim();
        const name = $("m-rname").value.trim();
        if (!code || !name) return alert("Code and Name required");
        state.rates.push({
          id: uid("r"),
          code,
          name,
          type: Number($("m-rtype").value),
          base: Number($("m-rbase").value || 0),
          ot: Number($("m-rot").value || 0),
        });
        saveState();
        hide($("modal"));
        renderRates();
      },
    );
  };
})();
