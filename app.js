(function () {
  var COOLING_DAYS = 7;
  var SALES_TEAM = [
    { id: "s1", name: "张经理", role: "manager" },
    { id: "s2", name: "李明", role: "sales" },
    { id: "s3", name: "王芳", role: "sales" },
    { id: "s4", name: "赵强", role: "sales" },
    { id: "s5", name: "刘洋", role: "sales" }
  ];

  var STAGE_LABELS = {
    initial_contact: "初步接触",
    need_confirmation: "需求确认",
    proposal: "方案报价",
    negotiation: "谈判",
    closed_won: "成交",
    closed_lost: "流失"
  };

  var STAGE_ORDER = [
    "initial_contact",
    "need_confirmation",
    "proposal",
    "negotiation",
    "closed_won",
    "closed_lost"
  ];

  var SOURCE_LABELS = {
    website: "官网表单",
    exhibition: "展会",
    referral: "转介绍"
  };

  var COMM_TYPE_LABELS = {
    phone: "电话",
    email: "邮件",
    visit: "拜访"
  };

  function genId() {
    return Date.now().toString(36) + Math.random().toString(36).substr(2, 9);
  }

  function formatDate(ts) {
    var d = new Date(ts);
    return (
      d.getFullYear() +
      "-" +
      pad(d.getMonth() + 1) +
      "-" +
      pad(d.getDate())
    );
  }

  function formatDateTime(ts) {
    var d = new Date(ts);
    return (
      formatDate(ts) +
      " " +
      pad(d.getHours()) +
      ":" +
      pad(d.getMinutes())
    );
  }

  function pad(n) {
    return n < 10 ? "0" + n : "" + n;
  }

  function daysBetween(a, b) {
    return Math.floor((b - a) / (1000 * 60 * 60 * 24));
  }

  function getOwnerName(id) {
    var m = SALES_TEAM.find(function (s) {
      return s.id === id;
    });
    return m ? m.name : id;
  }

  function saveData() {
    localStorage.setItem("crm_leads", JSON.stringify(store.leads));
    localStorage.setItem("crm_customers", JSON.stringify(store.customers));
    localStorage.setItem("crm_targets", JSON.stringify(store.targets));
    localStorage.setItem("crm_notifications", JSON.stringify(store.notifications));
  }

  function loadData() {
    try {
      store.leads = JSON.parse(localStorage.getItem("crm_leads")) || [];
      store.customers = JSON.parse(localStorage.getItem("crm_customers")) || [];
      store.targets = JSON.parse(localStorage.getItem("crm_targets")) || [];
      store.notifications = JSON.parse(localStorage.getItem("crm_notifications")) || [];
    } catch (e) {
      store.leads = [];
      store.customers = [];
      store.targets = [];
      store.notifications = [];
    }
  }

  var store = {
    leads: [],
    customers: [],
    targets: [],
    notifications: [],
    currentLeadId: null,
    convertLeadId: null
  };

  function addNotification(type, leadId, leadName, message) {
    var n = {
      id: genId(),
      type: type,
      leadId: leadId,
      leadName: leadName,
      message: message,
      read: false,
      createdAt: Date.now()
    };
    store.notifications.unshift(n);
    saveData();
    updateNotificationBadge();
    showToast(message, type === "deal_lost" ? "error" : type === "cooling_alert" ? "warning" : "info");
  }

  function checkCoolingStatus(lead) {
    if (
      lead.stage === "closed_won" ||
      lead.stage === "closed_lost"
    )
      return false;
    if (!lead.lastFollowUpAt) return daysBetween(lead.createdAt, Date.now()) > COOLING_DAYS;
    return daysBetween(lead.lastFollowUpAt, Date.now()) > COOLING_DAYS;
  }

  function scanCoolingLeads() {
    store.leads.forEach(function (lead) {
      var wasCooling = lead.isCooling;
      lead.isCooling = checkCoolingStatus(lead);
      if (lead.isCooling && !wasCooling) {
        addNotification(
          "cooling",
          lead.id,
          lead.name,
          "线索「" + lead.name + "」已超过" + COOLING_DAYS + "天未跟进，已标记为冷却"
        );
      }
    });
    saveData();
  }

  function navigateTo(page) {
    document.querySelectorAll(".page").forEach(function (p) {
      p.classList.remove("active");
    });
    document.getElementById(page + "-page").classList.add("active");
    document.querySelectorAll(".nav-item").forEach(function (n) {
      n.classList.remove("active");
      if (n.getAttribute("data-page") === page) n.classList.add("active");
    });
    if (page === "kanban") renderKanban();
    if (page === "analytics") renderAnalytics();
    if (page === "customers") renderCustomers();
    if (page === "targets") renderTargets();
    if (page === "notifications") renderNotifications();
  }

  function showToast(msg, type) {
    type = type || "info";
    var container = document.getElementById("toast-container");
    var el = document.createElement("div");
    el.className = "toast " + type;
    el.textContent = msg;
    container.appendChild(el);
    setTimeout(function () {
      el.remove();
    }, 3500);
  }

  function openModal(id) {
    document.getElementById(id).classList.add("active");
  }

  function closeModal(id) {
    document.getElementById(id).classList.remove("active");
  }

  function populateOwnerSelects() {
    var selects = [
      document.getElementById("lead-owner"),
      document.getElementById("filter-owner"),
      document.getElementById("analytics-owner"),
      document.getElementById("target-owner")
    ];
    selects.forEach(function (sel) {
      if (!sel) return;
      var existing = Array.from(sel.options).filter(function (o) {
        return o.value !== "";
      });
      existing.forEach(function (o) {
        o.remove();
      });
      SALES_TEAM.forEach(function (s) {
        var opt = document.createElement("option");
        opt.value = s.id;
        opt.textContent = s.name;
        sel.appendChild(opt);
      });
    });
  }

  function renderKanban() {
    var sourceFilter = document.getElementById("filter-source").value;
    var ownerFilter = document.getElementById("filter-owner").value;
    var coolingFilter = document.getElementById("filter-cooling").value;

    var filtered = store.leads.filter(function (l) {
      if (sourceFilter && l.source !== sourceFilter) return false;
      if (ownerFilter && l.owner !== ownerFilter) return false;
      if (coolingFilter === "cooling" && !l.isCooling) return false;
      if (coolingFilter === "active" && l.isCooling) return false;
      return true;
    });

    STAGE_ORDER.forEach(function (stage) {
      var col = document.getElementById("col-" + stage);
      var countEl = document.getElementById("count-" + stage);
      var stageLeads = filtered.filter(function (l) {
        return l.stage === stage;
      });
      countEl.textContent = stageLeads.length;
      col.innerHTML = "";

      if (stageLeads.length === 0) {
        col.innerHTML =
          '<div class="empty-state"><p>暂无线索</p></div>';
        return;
      }

      stageLeads.forEach(function (lead) {
        var card = document.createElement("div");
        card.className = "lead-card" + (lead.isCooling ? " cooling" : "");
        card.setAttribute("draggable", "true");
        card.setAttribute("data-lead-id", lead.id);

        card.innerHTML =
          '<div class="lead-card-name">' +
          escHtml(lead.name) +
          '</div>' +
          (lead.company
            ? '<div class="lead-card-company">' + escHtml(lead.company) + "</div>"
            : "") +
          '<div class="lead-card-meta">' +
          '<span class="lead-card-source">' + escHtml(SOURCE_LABELS[lead.source] || lead.source) + "</span>" +
          (lead.value
            ? '<span class="lead-card-value">\u00a5' + Number(lead.value).toLocaleString() + "</span>"
            : "") +
          "</div>" +
          '<div class="lead-card-meta" style="margin-top:6px">' +
          '<span class="lead-card-owner">' + escHtml(getOwnerName(lead.owner)) + "</span>" +
          "</div>";

        card.addEventListener("click", function () {
          openLeadDetail(lead.id);
        });

        card.addEventListener("dragstart", function (e) {
          e.dataTransfer.setData("text/plain", lead.id);
          card.classList.add("dragging");
        });

        card.addEventListener("dragend", function () {
          card.classList.remove("dragging");
        });

        col.appendChild(card);
      });
    });
  }

  function setupDragDrop() {
    STAGE_ORDER.forEach(function (stage) {
      var col = document.getElementById("col-" + stage);

      col.addEventListener("dragover", function (e) {
        e.preventDefault();
        col.classList.add("drag-over");
      });

      col.addEventListener("dragleave", function () {
        col.classList.remove("drag-over");
      });

      col.addEventListener("drop", function (e) {
        e.preventDefault();
        col.classList.remove("drag-over");
        var leadId = e.dataTransfer.getData("text/plain");
        var lead = store.leads.find(function (l) {
          return l.id === leadId;
        });
        if (!lead) return;

        var oldStage = lead.stage;
        var newStage = stage;

        if (oldStage === newStage) return;

        var oldLabel = STAGE_LABELS[oldStage];
        var newLabel = STAGE_LABELS[newStage];

        lead.stage = newStage;
        lead.updatedAt = Date.now();

        if (!lead.stageHistory) lead.stageHistory = [];
        lead.stageHistory.push({
          from: oldStage,
          to: newStage,
          date: Date.now(),
          note: oldLabel + " \u2192 " + newLabel
        });

        if (lead.communications && lead.communications.length > 0) {
          lead.lastFollowUpAt = Math.max.apply(
            null,
            lead.communications.map(function (c) {
              return c.date;
            })
          );
        }

        lead.isCooling = checkCoolingStatus(lead);

        saveData();

        if (newStage === "closed_won") {
          addNotification(
            "stage_advance",
            lead.id,
            lead.name,
            "线索「" + lead.name + "」已成交！"
          );
        } else if (newStage === "closed_lost") {
          addNotification(
            "deal_lost",
            lead.id,
            lead.name,
            "线索「" + lead.name + "」已流失"
          );
        } else if (STAGE_ORDER.indexOf(newStage) > STAGE_ORDER.indexOf(oldStage)) {
          addNotification(
            "stage_advance",
            lead.id,
            lead.name,
            "线索「" + lead.name + "」阶段推进：" + oldLabel + " \u2192 " + newLabel
          );
        }

        renderKanban();
      });
    });
  }

  function openLeadDetail(leadId) {
    var lead = store.leads.find(function (l) {
      return l.id === leadId;
    });
    if (!lead) return;
    store.currentLeadId = leadId;

    document.getElementById("detail-lead-name").textContent = lead.name;

    var basicInfo = document.getElementById("detail-basic-info");
    basicInfo.innerHTML =
      '<div class="detail-item"><span class="detail-label">公司</span><span class="detail-value">' +
      escHtml(lead.company || "-") +
      '</span></div>' +
      '<div class="detail-item"><span class="detail-label">电话</span><span class="detail-value">' +
      escHtml(lead.phone || "-") +
      '</span></div>' +
      '<div class="detail-item"><span class="detail-label">邮箱</span><span class="detail-value">' +
      escHtml(lead.email || "-") +
      '</span></div>' +
      '<div class="detail-item"><span class="detail-label">来源渠道</span><span class="detail-value">' +
      escHtml(SOURCE_LABELS[lead.source] || "-") +
      '</span></div>' +
      '<div class="detail-item"><span class="detail-label">当前阶段</span><span class="detail-value">' +
      escHtml(STAGE_LABELS[lead.stage] || "-") +
      '</span></div>' +
      '<div class="detail-item"><span class="detail-label">预计金额</span><span class="detail-value">' +
      (lead.value ? "\u00a5" + Number(lead.value).toLocaleString() : "-") +
      '</span></div>' +
      '<div class="detail-item"><span class="detail-label">负责人</span><span class="detail-value">' +
      escHtml(getOwnerName(lead.owner)) +
      '</span></div>' +
      '<div class="detail-item"><span class="detail-label">创建时间</span><span class="detail-value">' +
      formatDateTime(lead.createdAt) +
      '</span></div>' +
      '<div class="detail-item"><span class="detail-label">跟进状态</span><span class="detail-value ' +
      (lead.isCooling ? "cooling-tag" : "") +
      '">' +
      (lead.isCooling ? "冷却中" : "活跃") +
      '</span></div>' +
      (lead.notes
        ? '<div class="detail-item" style="grid-column:1/-1"><span class="detail-label">备注</span><span class="detail-value">' +
          escHtml(lead.notes) +
          "</span></div>"
        : "");

    var historyEl = document.getElementById("detail-stage-history");
    var hist = lead.stageHistory || [];
    if (hist.length === 0) {
      historyEl.innerHTML =
        '<div class="empty-state"><p>暂无阶段变更记录</p></div>';
    } else {
      historyEl.innerHTML = hist
        .slice()
        .reverse()
        .map(function (h) {
          var dotColor =
            STAGE_LABELS[h.to] === "成交"
              ? "var(--success)"
              : STAGE_LABELS[h.to] === "流失"
              ? "var(--danger)"
              : "var(--primary)";
          return (
            '<div class="stage-history-item">' +
            '<div class="stage-history-dot" style="background:' + dotColor + ';color:#fff">\u2713</div>' +
            '<div class="stage-history-content">' +
            '<div class="stage-history-text">' +
            escHtml(STAGE_LABELS[h.from] || "新建") +
            " \u2192 " +
            escHtml(STAGE_LABELS[h.to]) +
            "</div>" +
            '<div class="stage-history-date">' +
            formatDateTime(h.date) +
            "</div>" +
            "</div></div>"
          );
        })
        .join("");
    }

    renderTimeline(lead);

    var convertBtn = document.getElementById("btn-convert-lead");
    if (lead.stage === "closed_won") {
      convertBtn.style.display = "";
    } else {
      convertBtn.style.display = "none";
    }

    openModal("lead-detail-modal");
  }

  function renderTimeline(lead) {
    var timelineEl = document.getElementById("detail-timeline");
    var comms = lead.communications || [];

    if (comms.length === 0) {
      timelineEl.innerHTML =
        '<div class="empty-state"><p>暂无沟通记录</p></div>';
      return;
    }

    timelineEl.innerHTML = comms
      .slice()
      .sort(function (a, b) {
        return b.date - a.date;
      })
      .map(function (c) {
        var iconSymbol =
          c.type === "phone"
            ? "\u260E"
            : c.type === "email"
            ? "\u2709"
            : "\uD83C\uDFE0";
        return (
          '<div class="timeline-item">' +
          '<div class="timeline-icon ' + c.type + '">' + iconSymbol + "</div>" +
          '<div class="timeline-content">' +
          '<div class="timeline-type">' +
          escHtml(COMM_TYPE_LABELS[c.type] || c.type) +
          "</div>" +
          '<div class="timeline-text">' +
          escHtml(c.content) +
          "</div>" +
          '<div class="timeline-date">' +
          formatDateTime(c.date) +
          "</div>" +
          "</div></div>"
        );
      })
      .join("");
  }

  function handleSaveLead() {
    var id = document.getElementById("lead-id").value;
    var name = document.getElementById("lead-name").value.trim();
    var company = document.getElementById("lead-company").value.trim();
    var phone = document.getElementById("lead-phone").value.trim();
    var email = document.getElementById("lead-email").value.trim();
    var source = document.getElementById("lead-source").value;
    var stage = document.getElementById("lead-stage").value;
    var value = document.getElementById("lead-value").value;
    var owner = document.getElementById("lead-owner").value;
    var notes = document.getElementById("lead-notes").value.trim();

    if (!name || !phone || !source || !owner) {
      showToast("请填写所有必填项", "error");
      return;
    }

    if (id) {
      var lead = store.leads.find(function (l) {
        return l.id === id;
      });
      if (!lead) return;

      var oldStage = lead.stage;
      lead.name = name;
      lead.company = company;
      lead.phone = phone;
      lead.email = email;
      lead.source = source;
      lead.stage = stage;
      lead.value = value ? parseFloat(value) : null;
      lead.owner = owner;
      lead.notes = notes;
      lead.updatedAt = Date.now();

      if (oldStage !== stage) {
        if (!lead.stageHistory) lead.stageHistory = [];
        lead.stageHistory.push({
          from: oldStage,
          to: stage,
          date: Date.now(),
          note: STAGE_LABELS[oldStage] + " \u2192 " + STAGE_LABELS[stage]
        });

        if (stage === "closed_won") {
          addNotification(
            "stage_advance",
            lead.id,
            lead.name,
            "线索「" + lead.name + "」已成交！"
          );
        } else if (stage === "closed_lost") {
          addNotification(
            "deal_lost",
            lead.id,
            lead.name,
            "线索「" + lead.name + "」已流失"
          );
        } else if (STAGE_ORDER.indexOf(stage) > STAGE_ORDER.indexOf(oldStage)) {
          addNotification(
            "stage_advance",
            lead.id,
            lead.name,
            "线索「" + lead.name + "」阶段推进：" + STAGE_LABELS[oldStage] + " \u2192 " + STAGE_LABELS[stage]
          );
        }
      }

      lead.isCooling = checkCoolingStatus(lead);
      saveData();
      showToast("线索已更新", "success");
    } else {
      var newLead = {
        id: genId(),
        name: name,
        company: company,
        phone: phone,
        email: email,
        source: source,
        stage: stage || "initial_contact",
        value: value ? parseFloat(value) : null,
        owner: owner,
        notes: notes,
        createdAt: Date.now(),
        updatedAt: Date.now(),
        lastFollowUpAt: null,
        isCooling: false,
        communications: [],
        stageHistory: [
          {
            from: "",
            to: stage || "initial_contact",
            date: Date.now(),
            note: "创建线索，阶段：" + STAGE_LABELS[stage || "initial_contact"]
          }
        ]
      };
      newLead.isCooling = checkCoolingStatus(newLead);
      store.leads.push(newLead);
      saveData();
      showToast("线索已创建", "success");
    }

    closeModal("lead-modal");
    renderKanban();
  }

  function handleSaveCommunication() {
    var leadId = document.getElementById("comm-lead-id").value;
    var type = document.getElementById("comm-type").value;
    var dateVal = document.getElementById("comm-date").value;
    var content = document.getElementById("comm-content").value.trim();

    if (!type || !content) {
      showToast("请填写沟通方式和内容", "error");
      return;
    }

    var lead = store.leads.find(function (l) {
      return l.id === leadId;
    });
    if (!lead) return;

    var commDate = dateVal ? new Date(dateVal).getTime() : Date.now();

    lead.communications.push({
      id: genId(),
      type: type,
      content: content,
      date: commDate,
      createdBy: lead.owner
    });

    if (!lead.lastFollowUpAt || commDate > lead.lastFollowUpAt) {
      lead.lastFollowUpAt = commDate;
    }

    lead.updatedAt = Date.now();
    lead.isCooling = checkCoolingStatus(lead);
    saveData();

    closeModal("communication-modal");
    showToast("沟通记录已添加", "success");

    if (store.currentLeadId === leadId) {
      openLeadDetail(leadId);
    }
    renderKanban();
  }

  function handleConvertLead() {
    var lead = store.leads.find(function (l) {
      return l.id === store.convertLeadId;
    });
    if (!lead) return;

    var customer = {
      id: genId(),
      leadId: lead.id,
      name: lead.name,
      company: lead.company,
      phone: lead.phone,
      email: lead.email,
      source: lead.source,
      value: lead.value,
      owner: lead.owner,
      convertedAt: Date.now(),
      communications: (lead.communications || []).slice(),
      stageHistory: (lead.stageHistory || []).slice()
    };

    store.customers.push(customer);

    var idx = store.leads.findIndex(function (l) {
      return l.id === lead.id;
    });
    if (idx > -1) store.leads.splice(idx, 1);

    saveData();
    closeModal("convert-modal");
    closeModal("lead-detail-modal");
    showToast("线索已成功转化为客户", "success");
    renderKanban();
  }

  function handleDeleteLead() {
    if (!store.currentLeadId) return;
    var idx = store.leads.findIndex(function (l) {
      return l.id === store.currentLeadId;
    });
    if (idx > -1) {
      var name = store.leads[idx].name;
      store.leads.splice(idx, 1);
      saveData();
      closeModal("lead-detail-modal");
      showToast("线索「" + name + "」已删除", "warning");
      renderKanban();
    }
  }

  function renderCustomers() {
    var tbody = document.getElementById("customers-tbody");
    var search = (document.getElementById("customer-search").value || "").trim().toLowerCase();

    var filtered = store.customers.filter(function (c) {
      if (!search) return true;
      return (
        c.name.toLowerCase().indexOf(search) > -1 ||
        (c.company && c.company.toLowerCase().indexOf(search) > -1) ||
        (c.phone && c.phone.indexOf(search) > -1)
      );
    });

    if (filtered.length === 0) {
      tbody.innerHTML =
        '<tr><td colspan="7" class="empty-state"><p>暂无客户数据</p></td></tr>';
      return;
    }

    tbody.innerHTML = filtered
      .map(function (c) {
        return (
          "<tr>" +
          '<td><strong>' + escHtml(c.name) + "</strong></td>" +
          "<td>" + escHtml(c.company || "-") + "</td>" +
          "<td>" + escHtml(c.phone || "-") + "</td>" +
          "<td>" + escHtml(c.email || "-") + "</td>" +
          '<td><span class="source-badge source-' + c.source + '">' + escHtml(SOURCE_LABELS[c.source] || c.source) + "</span></td>" +
          "<td>" + formatDate(c.convertedAt) + "</td>" +
          '<td><button class="btn btn-sm btn-secondary view-customer-btn" data-id="' + c.id + '">查看</button></td>' +
          "</tr>"
        );
      })
      .join("");

    document.querySelectorAll(".view-customer-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var cid = this.getAttribute("data-id");
        viewCustomer(cid);
      });
    });
  }

  function viewCustomer(cid) {
    var c = store.customers.find(function (cu) {
      return cu.id === cid;
    });
    if (!c) return;

    store.currentLeadId = null;
    document.getElementById("detail-lead-name").textContent = c.name + "（客户）";

    var basicInfo = document.getElementById("detail-basic-info");
    basicInfo.innerHTML =
      '<div class="detail-item"><span class="detail-label">公司</span><span class="detail-value">' +
      escHtml(c.company || "-") +
      '</span></div>' +
      '<div class="detail-item"><span class="detail-label">电话</span><span class="detail-value">' +
      escHtml(c.phone || "-") +
      '</span></div>' +
      '<div class="detail-item"><span class="detail-label">邮箱</span><span class="detail-value">' +
      escHtml(c.email || "-") +
      '</span></div>' +
      '<div class="detail-item"><span class="detail-label">来源渠道</span><span class="detail-value">' +
      escHtml(SOURCE_LABELS[c.source] || "-") +
      '</span></div>' +
      '<div class="detail-item"><span class="detail-label">转化时间</span><span class="detail-value">' +
      formatDateTime(c.convertedAt) +
      '</span></div>' +
      '<div class="detail-item"><span class="detail-label">负责人</span><span class="detail-value">' +
      escHtml(getOwnerName(c.owner)) +
      '</span></div>';

    var historyEl = document.getElementById("detail-stage-history");
    var hist = c.stageHistory || [];
    if (hist.length === 0) {
      historyEl.innerHTML =
        '<div class="empty-state"><p>暂无阶段变更记录</p></div>';
    } else {
      historyEl.innerHTML = hist
        .slice()
        .reverse()
        .map(function (h) {
          return (
            '<div class="stage-history-item">' +
            '<div class="stage-history-dot" style="background:var(--primary);color:#fff">\u2713</div>' +
            '<div class="stage-history-content">' +
            '<div class="stage-history-text">' +
            escHtml(STAGE_LABELS[h.from] || "新建") +
            " \u2192 " +
            escHtml(STAGE_LABELS[h.to]) +
            "</div>" +
            '<div class="stage-history-date">' +
            formatDateTime(h.date) +
            "</div>" +
            "</div></div>"
          );
        })
        .join("");
    }

    var timelineEl = document.getElementById("detail-timeline");
    var comms = c.communications || [];
    if (comms.length === 0) {
      timelineEl.innerHTML =
        '<div class="empty-state"><p>暂无沟通记录</p></div>';
    } else {
      timelineEl.innerHTML = comms
        .slice()
        .sort(function (a, b) {
          return b.date - a.date;
        })
        .map(function (cc) {
          var iconSymbol =
            cc.type === "phone"
              ? "\u260E"
              : cc.type === "email"
              ? "\u2709"
              : "\uD83C\uDFE0";
          return (
            '<div class="timeline-item">' +
            '<div class="timeline-icon ' + cc.type + '">' + iconSymbol + "</div>" +
            '<div class="timeline-content">' +
            '<div class="timeline-type">' +
            escHtml(COMM_TYPE_LABELS[cc.type] || cc.type) +
            "</div>" +
            '<div class="timeline-text">' +
            escHtml(cc.content) +
            "</div>" +
            '<div class="timeline-date">' +
            formatDateTime(cc.date) +
            "</div>" +
            "</div></div>"
          );
        })
        .join("");
    }

    document.getElementById("btn-convert-lead").style.display = "none";
    openModal("lead-detail-modal");
  }

  function renderTargets() {
    var grid = document.getElementById("targets-grid");

    if (store.targets.length === 0) {
      grid.innerHTML =
        '<div class="empty-state" style="grid-column:1/-1"><p>暂未设定销售目标，点击"设定目标"开始</p></div>';
      return;
    }

    grid.innerHTML = store.targets
      .sort(function (a, b) {
        return b.month > a.month ? 1 : -1;
      })
      .map(function (t) {
        var pct = t.targetAmount > 0 ? Math.min((t.achievedAmount / t.targetAmount) * 100, 100) : 0;
        var cls = pct < 40 ? "low" : pct < 70 ? "medium" : "high";
        return (
          '<div class="target-card">' +
          '<div class="target-card-header">' +
          '<div class="target-month">' + escHtml(t.month) + '</div>' +
          '<div class="target-owner-label">' + escHtml(t.owner ? getOwnerName(t.owner) : "全团队") + "</div>" +
          "</div>" +
          '<div class="target-progress">' +
          '<div class="progress-bar"><div class="progress-fill ' + cls + '" style="width:' + pct + '%"></div></div>' +
          '<div class="progress-text">' +
          '<span>\u00a5' + Number(t.achievedAmount || 0).toLocaleString() + " / \u00a5" + Number(t.targetAmount).toLocaleString() + "</span>" +
          '<span class="progress-amount">' + pct.toFixed(1) + "%</span>" +
          "</div></div>" +
          '<div class="target-card-actions">' +
          '<button class="btn btn-sm btn-secondary edit-target-btn" data-id="' + t.id + '">编辑</button>' +
          '<button class="btn btn-sm btn-danger delete-target-btn" data-id="' + t.id + '">删除</button>' +
          "</div></div>"
        );
      })
      .join("");

    document.querySelectorAll(".edit-target-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        editTarget(this.getAttribute("data-id"));
      });
    });

    document.querySelectorAll(".delete-target-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        deleteTarget(this.getAttribute("data-id"));
      });
    });
  }

  function recalcTargetAchievement() {
    store.targets.forEach(function (t) {
      var monthStart = new Date(t.month + "-01").getTime();
      var monthEnd = new Date(t.month + "-31").getTime();

      var achieved = store.leads
        .filter(function (l) {
          if (l.stage !== "closed_won") return false;
          if (t.owner && l.owner !== t.owner) return false;
          var lastStageChange = (l.stageHistory || []).find(function (h) {
            return h.to === "closed_won";
          });
          if (!lastStageChange) return false;
          return lastStageChange.date >= monthStart && lastStageChange.date <= monthEnd;
        })
        .reduce(function (sum, l) {
          return sum + (l.value || 0);
        }, 0);

      t.achievedAmount = achieved;
    });

    var customersForTargets = store.customers.filter(function (c) {
      return c.value;
    });

    store.targets.forEach(function (t) {
      var monthStart = new Date(t.month + "-01").getTime();
      var monthEnd = new Date(t.month + "-31").getTime();

      var fromCustomers = customersForTargets
        .filter(function (c) {
          if (t.owner && c.owner !== t.owner) return false;
          return c.convertedAt >= monthStart && c.convertedAt <= monthEnd;
        })
        .reduce(function (sum, c) {
          return sum + (c.value || 0);
        }, 0);

      t.achievedAmount = Math.max(t.achievedAmount, fromCustomers);
    });

    saveData();
  }

  function handleSaveTarget() {
    var id = document.getElementById("target-id").value;
    var month = document.getElementById("target-month").value;
    var amount = document.getElementById("target-amount").value;
    var owner = document.getElementById("target-owner").value;

    if (!month || !amount) {
      showToast("请填写月份和目标金额", "error");
      return;
    }

    if (id) {
      var t = store.targets.find(function (tgt) {
        return tgt.id === id;
      });
      if (t) {
        t.month = month;
        t.targetAmount = parseFloat(amount);
        t.owner = owner;
      }
    } else {
      store.targets.push({
        id: genId(),
        month: month,
        targetAmount: parseFloat(amount),
        achievedAmount: 0,
        owner: owner
      });
    }

    recalcTargetAchievement();
    saveData();
    closeModal("target-modal");
    showToast("目标已保存", "success");
    renderTargets();
  }

  function editTarget(tid) {
    var t = store.targets.find(function (tgt) {
      return tgt.id === tid;
    });
    if (!t) return;
    document.getElementById("target-id").value = t.id;
    document.getElementById("target-month").value = t.month;
    document.getElementById("target-amount").value = t.targetAmount;
    document.getElementById("target-owner").value = t.owner || "";
    openModal("target-modal");
  }

  function deleteTarget(tid) {
    var idx = store.targets.findIndex(function (t) {
      return t.id === tid;
    });
    if (idx > -1) {
      store.targets.splice(idx, 1);
      saveData();
      renderTargets();
      showToast("目标已删除", "warning");
    }
  }

  function renderNotifications() {
    var list = document.getElementById("notifications-list");

    if (store.notifications.length === 0) {
      list.innerHTML =
        '<div class="empty-state"><p>暂无通知</p></div>';
      return;
    }

    list.innerHTML = store.notifications
      .map(function (n) {
        var iconClass =
          n.type === "stage_advance"
            ? "stage-advance"
            : n.type === "deal_lost"
            ? "deal-lost"
            : "cooling";
        var iconSymbol =
          n.type === "stage_advance"
            ? "\u2191"
            : n.type === "deal_lost"
            ? "\u2717"
            : "\u23F0";
        return (
          '<div class="notification-item' + (n.read ? "" : " unread") + '" data-id="' + n.id + '">' +
          '<div class="notification-icon ' + iconClass + '">' + iconSymbol + "</div>" +
          '<div class="notification-content">' +
          '<div class="notification-message">' + escHtml(n.message) + "</div>" +
          '<div class="notification-time">' + formatDateTime(n.createdAt) + "</div>" +
          "</div></div>"
        );
      })
      .join("");

    list.querySelectorAll(".notification-item.unread").forEach(function (el) {
      el.addEventListener("click", function () {
        var nid = this.getAttribute("data-id");
        markNotificationRead(nid);
        this.classList.remove("unread");
      });
    });
  }

  function markNotificationRead(nid) {
    var n = store.notifications.find(function (nt) {
      return nt.id === nid;
    });
    if (n) {
      n.read = true;
      saveData();
      updateNotificationBadge();
    }
  }

  function updateNotificationBadge() {
    var unread = store.notifications.filter(function (n) {
      return !n.read;
    }).length;
    var badge = document.getElementById("nav-notification-badge");
    badge.textContent = unread;
    badge.setAttribute("data-count", unread);
  }

  function renderAnalytics() {
    var period = parseInt(document.getElementById("analytics-period").value) || 30;
    var ownerFilter = document.getElementById("analytics-owner").value;
    var cutoff = Date.now() - period * 24 * 60 * 60 * 1000;

    var leads = store.leads.filter(function (l) {
      if (l.createdAt < cutoff) return false;
      if (ownerFilter && l.owner !== ownerFilter) return false;
      return true;
    });

    var totalLeads = leads.length;
    var closedWon = leads.filter(function (l) {
      return l.stage === "closed_won";
    }).length;
    var conversionRate = totalLeads > 0 ? ((closedWon / totalLeads) * 100).toFixed(1) : "0.0";

    document.getElementById("stat-total-leads").textContent = totalLeads;
    document.getElementById("stat-closed-won").textContent = closedWon;
    document.getElementById("stat-conversion-rate").textContent = conversionRate + "%";

    var wonLeads = leads.filter(function (l) {
      return l.stage === "closed_won";
    });
    var avgCycle = 0;
    if (wonLeads.length > 0) {
      var totalDays = wonLeads.reduce(function (sum, l) {
        var firstStage = (l.stageHistory || [])[0];
        var lastStage = (l.stageHistory || []).filter(function (h) {
          return h.to === "closed_won";
        })[0];
        if (firstStage && lastStage) {
          return sum + daysBetween(firstStage.date, lastStage.date);
        }
        return sum;
      }, 0);
      avgCycle = (totalDays / wonLeads.length).toFixed(0);
    }
    document.getElementById("stat-avg-cycle").textContent = avgCycle + "天";

    drawFunnelChart(leads);
    drawDwellChart(leads);
    drawCycleChart(wonLeads);
    drawSourceChart(leads);
  }

  function drawFunnelChart(leads) {
    var canvas = document.getElementById("funnel-chart");
    var ctx = canvas.getContext("2d");
    var dpr = window.devicePixelRatio || 1;
    canvas.width = canvas.offsetWidth * dpr;
    canvas.height = 350 * dpr;
    ctx.scale(dpr, dpr);
    var w = canvas.offsetWidth;
    var h = 350;
    ctx.clearRect(0, 0, w, h);

    var stages = STAGE_ORDER.slice(0, -1);
    var counts = stages.map(function (s) {
      return leads.filter(function (l) {
        return l.stage === s;
      }).length;
    });
    var maxCount = Math.max.apply(null, counts.concat([1]));

    var colors = [
      "#6366f1",
      "#3b82f6",
      "#f59e0b",
      "#f97316",
      "#10b981"
    ];

    var barW = 60;
    var gap = (w - stages.length * barW) / (stages.length + 1);
    var chartBottom = h - 50;
    var chartTop = 20;
    var chartH = chartBottom - chartTop;

    stages.forEach(function (s, i) {
      var x = gap + i * (barW + gap);
      var barH = maxCount > 0 ? (counts[i] / maxCount) * chartH : 0;
      var y = chartBottom - barH;

      ctx.fillStyle = colors[i];
      ctx.beginPath();
      roundedRect(ctx, x, y, barW, barH, 4);
      ctx.fill();

      ctx.fillStyle = "#374151";
      ctx.font = "12px -apple-system, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(counts[i], x + barW / 2, y - 6);

      ctx.fillStyle = "#6b7280";
      ctx.font = "11px -apple-system, sans-serif";
      ctx.fillText(STAGE_LABELS[s], x + barW / 2, chartBottom + 16);
    });

    stages.forEach(function (s, i) {
      if (i === 0) return;
      var prev = counts[i - 1];
      var curr = counts[i];
      var rate = prev > 0 ? ((curr / prev) * 100).toFixed(0) + "%" : "0%";
      var x = gap + (i - 0.5) * (barW + gap) + barW / 2;
      ctx.fillStyle = "#9ca3af";
      ctx.font = "11px -apple-system, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(rate, x, chartTop + 16);
    });
  }

  function drawDwellChart(leads) {
    var canvas = document.getElementById("dwell-chart");
    var ctx = canvas.getContext("2d");
    var dpr = window.devicePixelRatio || 1;
    canvas.width = canvas.offsetWidth * dpr;
    canvas.height = 350 * dpr;
    ctx.scale(dpr, dpr);
    var w = canvas.offsetWidth;
    var h = 350;
    ctx.clearRect(0, 0, w, h);

    var stages = STAGE_ORDER.slice(0, -1);
    var avgDays = stages.map(function (s) {
      var stageLeads = leads.filter(function (l) {
        return (l.stageHistory || []).some(function (h) {
          return h.from === s || h.to === s;
        });
      });
      if (stageLeads.length === 0) return 0;
      var totalDwell = stageLeads.reduce(function (sum, l) {
        var entries = (l.stageHistory || []).filter(function (h) {
          return h.to === s;
        });
        var exits = (l.stageHistory || []).filter(function (h) {
          return h.from === s;
        });
        if (entries.length > 0 && exits.length > 0) {
          return sum + daysBetween(entries[0].date, exits[0].date);
        }
        if (entries.length > 0 && l.stage === s) {
          return sum + daysBetween(entries[0].date, Date.now());
        }
        return sum;
      }, 0);
      return Math.round(totalDwell / stageLeads.length);
    });

    var maxDays = Math.max.apply(null, avgDays.concat([1]));
    var colors = ["#6366f1", "#3b82f6", "#f59e0b", "#f97316", "#10b981"];
    var barW = 50;
    var gap = (w - stages.length * barW) / (stages.length + 1);
    var chartBottom = h - 50;
    var chartTop = 20;
    var chartH = chartBottom - chartTop;

    stages.forEach(function (s, i) {
      var x = gap + i * (barW + gap);
      var barH = maxDays > 0 ? (avgDays[i] / maxDays) * chartH : 0;
      var y = chartBottom - barH;

      ctx.fillStyle = colors[i];
      ctx.beginPath();
      roundedRect(ctx, x, y, barW, barH, 4);
      ctx.fill();

      ctx.fillStyle = "#374151";
      ctx.font = "12px -apple-system, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(avgDays[i] + "天", x + barW / 2, y - 6);

      ctx.fillStyle = "#6b7280";
      ctx.font = "11px -apple-system, sans-serif";
      ctx.fillText(STAGE_LABELS[s], x + barW / 2, chartBottom + 16);
    });
  }

  function drawCycleChart(wonLeads) {
    var canvas = document.getElementById("cycle-chart");
    var ctx = canvas.getContext("2d");
    var dpr = window.devicePixelRatio || 1;
    canvas.width = canvas.offsetWidth * dpr;
    canvas.height = 350 * dpr;
    ctx.scale(dpr, dpr);
    var w = canvas.offsetWidth;
    var h = 350;
    ctx.clearRect(0, 0, w, h);

    if (wonLeads.length === 0) {
      ctx.fillStyle = "#9ca3af";
      ctx.font = "14px -apple-system, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("暂无成交数据", w / 2, h / 2);
      return;
    }

    var cycles = wonLeads.map(function (l) {
      var first = (l.stageHistory || [])[0];
      var last = (l.stageHistory || []).filter(function (h) {
        return h.to === "closed_won";
      })[0];
      if (first && last) return daysBetween(first.date, last.date);
      return 0;
    }).filter(function (d) {
      return d > 0;
    });

    if (cycles.length === 0) {
      ctx.fillStyle = "#9ca3af";
      ctx.font = "14px -apple-system, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("暂无成交周期数据", w / 2, h / 2);
      return;
    }

    var buckets = { "1-7天": 0, "8-14天": 0, "15-30天": 0, "31-60天": 0, "60天以上": 0 };
    cycles.forEach(function (d) {
      if (d <= 7) buckets["1-7天"]++;
      else if (d <= 14) buckets["8-14天"]++;
      else if (d <= 30) buckets["15-30天"]++;
      else if (d <= 60) buckets["31-60天"]++;
      else buckets["60天以上"]++;
    });

    var labels = Object.keys(buckets);
    var values = labels.map(function (k) {
      return buckets[k];
    });
    var maxVal = Math.max.apply(null, values.concat([1]));
    var colors = ["#10b981", "#3b82f6", "#6366f1", "#f59e0b", "#ef4444"];
    var barW = 50;
    var gap = (w - labels.length * barW) / (labels.length + 1);
    var chartBottom = h - 50;
    var chartTop = 20;
    var chartH = chartBottom - chartTop;

    labels.forEach(function (lbl, i) {
      var x = gap + i * (barW + gap);
      var barH = maxVal > 0 ? (values[i] / maxVal) * chartH : 0;
      var y = chartBottom - barH;

      ctx.fillStyle = colors[i];
      ctx.beginPath();
      roundedRect(ctx, x, y, barW, barH, 4);
      ctx.fill();

      ctx.fillStyle = "#374151";
      ctx.font = "12px -apple-system, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(values[i], x + barW / 2, y - 6);

      ctx.fillStyle = "#6b7280";
      ctx.font = "11px -apple-system, sans-serif";
      ctx.fillText(lbl, x + barW / 2, chartBottom + 16);
    });
  }

  function drawSourceChart(leads) {
    var canvas = document.getElementById("source-chart");
    var ctx = canvas.getContext("2d");
    var dpr = window.devicePixelRatio || 1;
    canvas.width = canvas.offsetWidth * dpr;
    canvas.height = 350 * dpr;
    ctx.scale(dpr, dpr);
    var w = canvas.offsetWidth;
    var h = 350;
    ctx.clearRect(0, 0, w, h);

    var sources = ["website", "exhibition", "referral"];
    var sourceLabels = ["官网表单", "展会", "转介绍"];
    var colors = ["#3b82f6", "#f59e0b", "#7c3aed"];

    var totalBySource = sources.map(function (s) {
      return leads.filter(function (l) {
        return l.source === s;
      }).length;
    });
    var wonBySource = sources.map(function (s) {
      return leads.filter(function (l) {
        return l.source === s && l.stage === "closed_won";
      }).length;
    });

    var maxVal = Math.max.apply(null, totalBySource.concat([1]));
    var groupW = 70;
    var barW = 25;
    var gap = (w - sources.length * groupW) / (sources.length + 1);
    var chartBottom = h - 50;
    var chartTop = 20;
    var chartH = chartBottom - chartTop;

    sources.forEach(function (s, i) {
      var x = gap + i * (groupW + gap);

      var totalH = maxVal > 0 ? (totalBySource[i] / maxVal) * chartH : 0;
      var y1 = chartBottom - totalH;
      ctx.fillStyle = colors[i];
      ctx.globalAlpha = 0.4;
      ctx.beginPath();
      roundedRect(ctx, x, y1, barW, totalH, 4);
      ctx.fill();
      ctx.globalAlpha = 1;

      ctx.fillStyle = "#374151";
      ctx.font = "11px -apple-system, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(totalBySource[i], x + barW / 2, y1 - 6);

      var wonH = maxVal > 0 ? (wonBySource[i] / maxVal) * chartH : 0;
      var y2 = chartBottom - wonH;
      ctx.fillStyle = colors[i];
      ctx.beginPath();
      roundedRect(ctx, x + barW + 4, y2, barW, wonH, 4);
      ctx.fill();

      ctx.fillStyle = "#374151";
      ctx.font = "11px -apple-system, sans-serif";
      ctx.fillText(wonBySource[i], x + barW + 4 + barW / 2, y2 - 6);

      ctx.fillStyle = "#6b7280";
      ctx.font = "11px -apple-system, sans-serif";
      ctx.fillText(sourceLabels[i], x + groupW / 2, chartBottom + 16);
    });

    ctx.fillStyle = "#9ca3af";
    ctx.font = "11px -apple-system, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText("\u25A0 总线索  \u25A0 已成交", w - 130, 20);
  }

  function roundedRect(ctx, x, y, w, h, r) {
    if (h < 0) { y += h; h = -h; }
    if (h < r * 2) r = h / 2;
    if (w < r * 2) r = w / 2;
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.arcTo(x + w, y, x + w, y + r, r);
    ctx.lineTo(x + w, y + h);
    ctx.lineTo(x, y + h);
    ctx.lineTo(x, y + r);
    ctx.arcTo(x, y, x + r, y, r);
    ctx.closePath();
  }

  function escHtml(s) {
    var div = document.createElement("div");
    div.textContent = s || "";
    return div.innerHTML;
  }

  function generateSampleData() {
    if (store.leads.length > 0) return;

    var now = Date.now();
    var day = 24 * 60 * 60 * 1000;

    var sampleLeads = [
      {
        name: "陈志远", company: "华创科技有限公司", phone: "13800138001", email: "chen@huachuang.com",
        source: "website", stage: "need_confirmation", value: 120000, owner: "s2",
        createdAt: now - 15 * day, updatedAt: now - 2 * day, lastFollowUpAt: now - 2 * day,
        communications: [
          { id: genId(), type: "phone", content: "首次电话沟通，了解客户基本需求，对方对产品方案感兴趣", date: now - 14 * day, createdBy: "s2" },
          { id: genId(), type: "email", content: "发送产品介绍及方案初稿", date: now - 10 * day, createdBy: "s2" },
          { id: genId(), type: "visit", content: "上门拜访，与客户技术总监深入交流需求细节", date: now - 2 * day, createdBy: "s2" }
        ],
        stageHistory: [
          { from: "", to: "initial_contact", date: now - 15 * day, note: "创建线索" },
          { from: "initial_contact", to: "need_confirmation", date: now - 2 * day, note: "需求确认中" }
        ]
      },
      {
        name: "林美玲", company: "盛达集团", phone: "13900139002", email: "lin@shengda.com",
        source: "exhibition", stage: "proposal", value: 350000, owner: "s3",
        createdAt: now - 30 * day, updatedAt: now - 1 * day, lastFollowUpAt: now - 1 * day,
        communications: [
          { id: genId(), type: "phone", content: "展会上交换名片后首次回访电话", date: now - 28 * day, createdBy: "s3" },
          { id: genId(), type: "visit", content: "到客户公司进行需求调研", date: now - 20 * day, createdBy: "s3" },
          { id: genId(), type: "email", content: "发送正式报价方案", date: now - 5 * day, createdBy: "s3" },
          { id: genId(), type: "phone", content: "跟进报价反馈，客户表示需要内部讨论", date: now - 1 * day, createdBy: "s3" }
        ],
        stageHistory: [
          { from: "", to: "initial_contact", date: now - 30 * day, note: "创建线索" },
          { from: "initial_contact", to: "need_confirmation", date: now - 20 * day, note: "需求确认" },
          { from: "need_confirmation", to: "proposal", date: now - 5 * day, note: "方案报价" }
        ]
      },
      {
        name: "王建国", company: "新锐信息技术", phone: "13700137003", email: "wang@xinrui.com",
        source: "referral", stage: "negotiation", value: 280000, owner: "s4",
        createdAt: now - 45 * day, updatedAt: now - 3 * day, lastFollowUpAt: now - 3 * day,
        communications: [
          { id: genId(), type: "phone", content: "通过老客户介绍首次联系", date: now - 44 * day, createdBy: "s4" },
          { id: genId(), type: "visit", content: "首次上门拜访，了解项目规模", date: now - 38 * day, createdBy: "s4" },
          { id: genId(), type: "email", content: "发送定制化方案", date: now - 30 * day, createdBy: "s4" },
          { id: genId(), type: "phone", content: "就合同条款进行初步协商", date: now - 10 * day, createdBy: "s4" },
          { id: genId(), type: "visit", content: "面对面谈判，讨论价格折扣", date: now - 3 * day, createdBy: "s4" }
        ],
        stageHistory: [
          { from: "", to: "initial_contact", date: now - 45 * day, note: "创建线索" },
          { from: "initial_contact", to: "need_confirmation", date: now - 38 * day, note: "需求确认" },
          { from: "need_confirmation", to: "proposal", date: now - 30 * day, note: "方案报价" },
          { from: "proposal", to: "negotiation", date: now - 10 * day, note: "进入谈判" }
        ]
      },
      {
        name: "赵雪梅", company: "鸿运实业", phone: "13600136004", email: "zhao@hongyun.com",
        source: "website", stage: "closed_won", value: 180000, owner: "s2",
        createdAt: now - 60 * day, updatedAt: now - 5 * day, lastFollowUpAt: now - 5 * day,
        communications: [
          { id: genId(), type: "phone", content: "官网留资后首次电话联系", date: now - 58 * day, createdBy: "s2" },
          { id: genId(), type: "visit", content: "上门做产品演示", date: now - 45 * day, createdBy: "s2" },
          { id: genId(), type: "email", content: "发送商务合同", date: now - 15 * day, createdBy: "s2" },
          { id: genId(), type: "phone", content: "确认签约，客户付款", date: now - 5 * day, createdBy: "s2" }
        ],
        stageHistory: [
          { from: "", to: "initial_contact", date: now - 60 * day, note: "创建线索" },
          { from: "initial_contact", to: "need_confirmation", date: now - 45 * day, note: "需求确认" },
          { from: "need_confirmation", to: "proposal", date: now - 30 * day, note: "方案报价" },
          { from: "proposal", to: "negotiation", date: now - 15 * day, note: "进入谈判" },
          { from: "negotiation", to: "closed_won", date: now - 5 * day, note: "成交" }
        ]
      },
      {
        name: "孙浩然", company: "鼎盛建设", phone: "13500135005", email: "sun@dingsheng.com",
        source: "exhibition", stage: "closed_lost", value: 220000, owner: "s5",
        createdAt: now - 40 * day, updatedAt: now - 8 * day, lastFollowUpAt: now - 8 * day,
        communications: [
          { id: genId(), type: "phone", content: "展会后首次电话回访", date: now - 38 * day, createdBy: "s5" },
          { id: genId(), type: "email", content: "发送方案资料", date: now - 30 * day, createdBy: "s5" },
          { id: genId(), type: "phone", content: "客户反馈选择了竞品方案", date: now - 8 * day, createdBy: "s5" }
        ],
        stageHistory: [
          { from: "", to: "initial_contact", date: now - 40 * day, note: "创建线索" },
          { from: "initial_contact", to: "need_confirmation", date: now - 30 * day, note: "需求确认" },
          { from: "need_confirmation", to: "closed_lost", date: now - 8 * day, note: "流失-选择竞品" }
        ]
      },
      {
        name: "周丽华", company: "万通电子", phone: "13400134006", email: "zhou@wantong.com",
        source: "referral", stage: "initial_contact", value: 95000, owner: "s3",
        createdAt: now - 3 * day, updatedAt: now - 3 * day, lastFollowUpAt: null,
        communications: [],
        stageHistory: [
          { from: "", to: "initial_contact", date: now - 3 * day, note: "创建线索" }
        ]
      },
      {
        name: "吴明辉", company: "凯旋传媒", phone: "13300133007", email: "wu@kaixuan.com",
        source: "website", stage: "need_confirmation", value: 150000, owner: "s4",
        createdAt: now - 20 * day, updatedAt: now - 12 * day, lastFollowUpAt: now - 12 * day,
        communications: [
          { id: genId(), type: "phone", content: "首次电话沟通，了解媒体行业需求", date: now - 18 * day, createdBy: "s4" },
          { id: genId(), type: "email", content: "发送行业解决方案", date: now - 12 * day, createdBy: "s4" }
        ],
        stageHistory: [
          { from: "", to: "initial_contact", date: now - 20 * day, note: "创建线索" },
          { from: "initial_contact", to: "need_confirmation", date: now - 12 * day, note: "需求确认中" }
        ]
      },
      {
        name: "郑晓东", company: "天合能源", phone: "13200132008", email: "zheng@tianhe.com",
        source: "exhibition", stage: "proposal", value: 420000, owner: "s2",
        createdAt: now - 25 * day, updatedAt: now - 4 * day, lastFollowUpAt: now - 4 * day,
        communications: [
          { id: genId(), type: "visit", content: "展会现场深度交流", date: now - 25 * day, createdBy: "s2" },
          { id: genId(), type: "phone", content: "电话确认需求范围", date: now - 18 * day, createdBy: "s2" },
          { id: genId(), type: "email", content: "发送详细报价方案", date: now - 8 * day, createdBy: "s2" },
          { id: genId(), type: "phone", content: "客户对报价有疑虑，需要调整", date: now - 4 * day, createdBy: "s2" }
        ],
        stageHistory: [
          { from: "", to: "initial_contact", date: now - 25 * day, note: "创建线索" },
          { from: "initial_contact", to: "need_confirmation", date: now - 18 * day, note: "需求确认" },
          { from: "need_confirmation", to: "proposal", date: now - 8 * day, note: "方案报价" }
        ]
      },
      {
        name: "何秀英", company: "嘉禾教育", phone: "13100131009", email: "he@jiahe.edu",
        source: "website", stage: "initial_contact", value: 68000, owner: "s5",
        createdAt: now - 10 * day, updatedAt: now - 10 * day, lastFollowUpAt: null,
        communications: [],
        stageHistory: [
          { from: "", to: "initial_contact", date: now - 10 * day, note: "创建线索" }
        ]
      },
      {
        name: "刘大伟", company: "博远物流", phone: "13000130010", email: "liu@boyuan.com",
        source: "referral", stage: "closed_won", value: 260000, owner: "s3",
        createdAt: now - 50 * day, updatedAt: now - 3 * day, lastFollowUpAt: now - 3 * day,
        communications: [
          { id: genId(), type: "phone", content: "老客户介绍首次联系", date: now - 49 * day, createdBy: "s3" },
          { id: genId(), type: "visit", content: "现场调研物流系统需求", date: now - 40 * day, createdBy: "s3" },
          { id: genId(), type: "email", content: "发送物流行业解决方案", date: now - 30 * day, createdBy: "s3" },
          { id: genId(), type: "visit", content: "商务谈判", date: now - 10 * day, createdBy: "s3" },
          { id: genId(), type: "phone", content: "签约确认", date: now - 3 * day, createdBy: "s3" }
        ],
        stageHistory: [
          { from: "", to: "initial_contact", date: now - 50 * day, note: "创建线索" },
          { from: "initial_contact", to: "need_confirmation", date: now - 40 * day, note: "需求确认" },
          { from: "need_confirmation", to: "proposal", date: now - 30 * day, note: "方案报价" },
          { from: "proposal", to: "negotiation", date: now - 10 * day, note: "进入谈判" },
          { from: "negotiation", to: "closed_won", date: now - 3 * day, note: "成交" }
        ]
      }
    ];

    sampleLeads.forEach(function (l) {
      l.id = genId();
      l.isCooling = checkCoolingStatus(l);
    });

    store.leads = sampleLeads;

    store.targets = [
      { id: genId(), month: "2026-06", targetAmount: 500000, achievedAmount: 0, owner: "" },
      { id: genId(), month: "2026-07", targetAmount: 600000, achievedAmount: 0, owner: "" }
    ];

    recalcTargetAchievement();
    saveData();
  }

  function init() {
    loadData();
    generateSampleData();
    populateOwnerSelects();
    setupDragDrop();
    renderKanban();
    updateNotificationBadge();
    scanCoolingLeads();

    document.querySelectorAll(".nav-item").forEach(function (item) {
      item.addEventListener("click", function (e) {
        e.preventDefault();
        var page = this.getAttribute("data-page");
        if (page) navigateTo(page);
      });
    });

    document.querySelectorAll("[data-close]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        closeModal(this.getAttribute("data-close"));
      });
    });

    document.querySelectorAll(".modal-overlay").forEach(function (overlay) {
      overlay.addEventListener("click", function (e) {
        if (e.target === overlay) {
          overlay.classList.remove("active");
        }
      });
    });

    document.getElementById("btn-add-lead").addEventListener("click", function () {
      document.getElementById("lead-form").reset();
      document.getElementById("lead-id").value = "";
      document.getElementById("lead-modal-title").textContent = "新增线索";
      document.getElementById("lead-stage").value = "initial_contact";
      openModal("lead-modal");
    });

    document.getElementById("btn-save-lead").addEventListener("click", handleSaveLead);

    document.getElementById("btn-add-communication").addEventListener("click", function () {
      document.getElementById("communication-form").reset();
      document.getElementById("comm-lead-id").value = store.currentLeadId || "";
      var now = new Date();
      document.getElementById("comm-date").value =
        now.getFullYear() +
        "-" +
        pad(now.getMonth() + 1) +
        "-" +
        pad(now.getDate()) +
        "T" +
        pad(now.getHours()) +
        ":" +
        pad(now.getMinutes());
      openModal("communication-modal");
    });

    document.getElementById("btn-save-communication").addEventListener("click", handleSaveCommunication);

    document.getElementById("btn-convert-lead").addEventListener("click", function () {
      var lead = store.leads.find(function (l) {
        return l.id === store.currentLeadId;
      });
      if (!lead) return;
      store.convertLeadId = lead.id;
      document.getElementById("convert-lead-name").textContent = lead.name;
      openModal("convert-modal");
    });

    document.getElementById("btn-confirm-convert").addEventListener("click", handleConvertLead);

    document.getElementById("btn-delete-lead").addEventListener("click", handleDeleteLead);

    document.getElementById("btn-add-target").addEventListener("click", function () {
      document.getElementById("target-form").reset();
      document.getElementById("target-id").value = "";
      var now = new Date();
      document.getElementById("target-month").value =
        now.getFullYear() + "-" + pad(now.getMonth() + 1);
      openModal("target-modal");
    });

    document.getElementById("btn-save-target").addEventListener("click", handleSaveTarget);

    document.getElementById("btn-mark-all-read").addEventListener("click", function () {
      store.notifications.forEach(function (n) {
        n.read = true;
      });
      saveData();
      updateNotificationBadge();
      renderNotifications();
    });

    document.getElementById("filter-source").addEventListener("change", renderKanban);
    document.getElementById("filter-owner").addEventListener("change", renderKanban);
    document.getElementById("filter-cooling").addEventListener("change", renderKanban);

    document.getElementById("customer-search").addEventListener("input", renderCustomers);

    document.getElementById("analytics-period").addEventListener("change", renderAnalytics);
    document.getElementById("analytics-owner").addEventListener("change", renderAnalytics);

    setInterval(function () {
      scanCoolingLeads();
    }, 60000);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
