(() => {
  const $ = (selector) => document.querySelector(selector);
  const catalog = {
    hero: ["Hero", { eyebrow: "معرفی", title: "عنوان اصلی", body: "متن معرفی", ctaLabel: "تماس", ctaHref: "/contact.html" }],
    richText: ["متن", { heading: "عنوان بخش", paragraphs: ["متن پاراگراف"] }],
    projectGrid: ["شبکه پروژه‌ها", { heading: "پروژه‌های منتخب", limit: 12 }],
    experienceTimeline: ["تجربه‌ها", { heading: "سوابق کاری", limit: 10 }],
    skills: ["مهارت‌ها", { heading: "مهارت‌ها", limit: 30 }],
    services: ["خدمات", { heading: "خدمات", limit: 10 }],
    testimonials: ["دیدگاه‌ها", { heading: "نظر مشتریان", limit: 10 }],
    postList: ["مطالب", { heading: "آخرین نوشته‌ها", limit: 5 }],
    contactCta: ["دعوت به تماس", { title: "همکاری کنیم؟", body: "برای شروع گفتگو پیام بدهید.", label: "تماس", href: "/contact.html" }],
    spacer: ["فاصله", { height: 32 }],
    image: ["تصویر", { src: "/uploads/", alt: "توضیح تصویر", caption: "" }],
    columns: ["ستون‌ها", { columns: [[], []] }]
  };
  const newId = () => "b-" + crypto.randomUUID().replaceAll("-", "").slice(0, 16);
  let selectedId = null;
  let selectedParentId = null;
  let dragId = null;

  function pageList() { return Array.isArray(currentSite?.pages) ? currentSite.pages : []; }
  function pageKey(page) { return page.locale + ":" + page.path; }
  function currentPage() { return pageList().find((page) => pageKey(page) === $("#builder-page").value); }

  function ensureDraftArrays() {
    currentSite.pages ||= [];
    currentSite.customElements ||= [];
    currentSite.design ||= {};
  }
  function refreshPreview(reloadFrame = false) {
    const page = currentPage();
    const path = page?.path || "/";
    const langPath = page?.locale === "en" && path === "/" ? "/en/" : page?.locale === "en" ? "/en" + path : path;
    const previewUrl = langPath + (langPath.includes("?") ? "&" : "?") + "preview=1";
    $("#builder-preview").href = previewUrl;
    $("#preview-draft").href = previewUrl;
    const frame = $("#builder-preview-frame");
    if (frame && (reloadFrame || !frame.src)) frame.src = previewUrl;
  }
  function updatePagePicker(preferredKey = "") {
    const select = $("#builder-page");
    const chosen = preferredKey || select.value;
    select.replaceChildren();
    for (const page of pageList()) select.add(new Option((page.locale === "fa" ? "FA" : "EN") + " · " + page.path + " — " + page.title, pageKey(page)));
    if ([...select.options].some((option) => option.value === chosen)) select.value = chosen;
    else if (select.options.length) select.selectedIndex = 0;
    renderPage();
  }
  function updatePage(page, key, value) {
    const data = key.split(".");
    let target = page;
    for (const part of data.slice(0, -1)) target = target[part] ||= {};
    target[data.at(-1)] = value;
  }
  function setFieldValue(block, path, value) {
    const parts = path.split(".");
    let target = block;
    for (const part of parts.slice(0, -1)) target = target[part] ||= {};
    target[parts.at(-1)] = value;
  }
  function createControl(labelText, value, onChange, multiline = false, type = "text") {
    const label = document.createElement("label");
    label.textContent = labelText;
    const input = document.createElement(multiline ? "textarea" : "input");
    if (!multiline) input.type = type;
    else input.rows = 3;
    input.value = value == null ? "" : String(value);
    input.addEventListener("input", () => onChange(input.value));
    label.append(input);
    return label;
  }
  function blockFields(block) {
    const data = block.data;
    const fields = [];
    const add = (label, key, multiline = false, type = "text") => fields.push(createControl(label, data[key], (value) => { data[key] = type === "number" ? Number(value) : value; renderCanvas(); }, multiline, type));
    if (block.type === "hero") {
      add("پیش‌عنوان", "eyebrow"); add("عنوان", "title"); add("متن", "body", true); add("متن دکمه", "ctaLabel"); add("پیوند دکمه", "ctaHref");
    } else if (block.type === "richText") {
      add("عنوان", "heading"); fields.push(createControl("پاراگراف‌ها (هر خط یک پاراگراف)", (data.paragraphs || []).join("\n"), (v) => { data.paragraphs = v.split("\n").filter(Boolean); renderCanvas(); }, true));
    } else if (block.type === "contactCta") {
      add("عنوان", "title"); add("متن", "body", true); add("متن دکمه", "label"); add("پیوند", "href");
    } else if (block.type === "spacer") add("ارتفاع (۸ تا ۲۴۰)", "height", false, "number");
    else if (block.type === "image") { add("مسیر تصویر مجاز", "src"); add("متن جایگزین", "alt"); add("زیرنویس", "caption"); }
    else if (block.type === "customElement") {
      const options = document.createElement("label"); options.textContent = "المان";
      const select = document.createElement("select");
      select.add(new Option("انتخاب المان", ""));
      for (const item of currentSite.customElements || []) select.add(new Option(item.name, item.id));
      select.value = data.elementId || "";
      select.addEventListener("change", () => { data.elementId = select.value; data.props = {}; renderInspector(block); });
      options.append(select); fields.push(options);
      const definition = currentSite.customElements?.find((item) => item.id === data.elementId);
      if (definition) for (const [key, schema] of Object.entries(definition.inputSchema || {})) {
        fields.push(createControl(key, data.props?.[key], (v) => { data.props ||= {}; data.props[key] = schema.type === "number" ? Number(v) : schema.type === "boolean" ? v === "true" : v; renderCanvas(); }, false, schema.type === "number" ? "number" : "text"));
      }
    } else if (block.type !== "columns") {
      add("عنوان بخش", "heading");
      add("تعداد", "limit", false, "number");
    }
    const style = document.createElement("fieldset");
    const legend = document.createElement("legend"); legend.textContent = "ظاهر بلوک"; style.append(legend);
    for (const [key, label, values] of [
      ["alignment", "چیدمان", ["start", "center", "end"]],
      ["background", "پس‌زمینه", ["default", "surface", "accent", "transparent"]],
      ["spacing", "فاصله", ["compact", "normal", "spacious"]]
    ]) {
      const control = document.createElement("label"); control.textContent = label;
      const select = document.createElement("select");
      for (const value of values) select.add(new Option(value, value));
      select.value = block.styles?.[key] || (key === "background" ? "default" : "normal");
      select.addEventListener("change", () => { block.styles ||= {}; if (key === "background" && select.value === "default") delete block.styles[key]; else block.styles[key] = select.value; renderCanvas(); });
      control.append(select); style.append(control);
    }
    fields.push(style);
    return fields;
  }
  function findBlock(blocks, id) {
    for (const block of blocks || []) {
      if (block.id === id) return block;
      if (block.type === "columns") {
        const nested = findBlock(block.data.columns.flat(), id);
        if (nested) return nested;
      }
    }
    return null;
  }
  function removeBlock(blocks, id) {
    const index = blocks.findIndex((item) => item.id === id);
    if (index >= 0) { blocks.splice(index, 1); return true; }
    for (const block of blocks) {
      if (block.type === "columns" && removeBlock(block.data.columns.flat(), id)) {
        for (const column of block.data.columns) {
          const nestedIndex = column.findIndex((item) => item.id === id);
          if (nestedIndex >= 0) { column.splice(nestedIndex, 1); return true; }
        }
      }
    }
    return false;
  }
  function makeBlock(type, elementId = "") {
    if (type === "customElement") return {id:newId(),type,version:1,data:{elementId,props:{}}};
    const template = catalog[type];
    return template ? {id:newId(),type,version:1,data:structuredClone(template[1])} : null;
  }
  function renderInspector(block, parentBlock = null) {
    const inspector = $("#builder-inspector");
    inspector.replaceChildren();
    const title = document.createElement("h4"); title.textContent = "ویژگی‌های بخش"; inspector.append(title);
    for (const field of blockFields(block)) inspector.append(field);
    if (parentBlock) {
      const back = document.createElement("button"); back.type = "button"; back.className = "ghost"; back.textContent = "بازگشت به ستون‌ها";
      back.addEventListener("click", () => { selectedId = parentBlock.id; selectedParentId = null; renderPage(); });
      inspector.append(back);
    }
    if (block.type === "columns") {
      block.data.columns.forEach((column, columnIndex) => {
        const group = document.createElement("fieldset");
        const legend = document.createElement("legend"); legend.textContent = "ستون " + (columnIndex + 1); group.append(legend);
        for (const type of Object.keys(catalog).filter((item) => item !== "columns")) {
          const add = document.createElement("button"); add.type = "button"; add.className = "ghost"; add.textContent = "+ " + catalog[type][0];
          add.addEventListener("click", () => { column.push(makeBlock(type)); renderPage(); });
          group.append(add);
        }
        for (const element of currentSite.customElements || []) {
          const add = document.createElement("button"); add.type = "button"; add.className = "ghost"; add.textContent = "+ " + element.name;
          add.addEventListener("click", () => { column.push(makeBlock("customElement", element.id)); renderPage(); });
          group.append(add);
        }
        column.forEach((child, index) => {
          const row = document.createElement("div"); row.className = "builder-nested-row";
          const label = document.createElement("span"); label.textContent = (catalog[child.type]?.[0] || child.type) + " " + (index + 1);
          const edit = document.createElement("button"); edit.type = "button"; edit.className = "ghost"; edit.textContent = "ویرایش";
          edit.addEventListener("click", () => { selectedId = child.id; selectedParentId = block.id; renderInspector(child, block); });
          row.append(label, edit);
          for (const [title, delta] of [["↑",-1],["↓",1]]) {
            const move = document.createElement("button"); move.type = "button"; move.className = "ghost"; move.textContent = title; move.disabled = index + delta < 0 || index + delta >= column.length;
            move.addEventListener("click", () => { [column[index],column[index+delta]] = [column[index+delta],column[index]]; renderInspector(block); });
            row.append(move);
          }
          const duplicate = document.createElement("button"); duplicate.type = "button"; duplicate.className = "ghost"; duplicate.textContent = "تکثیر";\n          duplicate.addEventListener("click", () => { const copy = structuredClone(child); copy.id = newId(); column.splice(index + 1, 0, copy); renderInspector(block); });\n          row.append(duplicate);\n          const removeChild = document.createElement("button"); removeChild.type = "button"; removeChild.className = "ghost danger"; removeChild.textContent = "حذف";
          removeChild.addEventListener("click", () => { column.splice(index,1); renderInspector(block); });
          row.append(removeChild); group.append(row);
        });
        inspector.append(group);
      });
    }
    const remove = document.createElement("button"); remove.type = "button"; remove.className = "ghost danger"; remove.textContent = "حذف بخش";
    remove.addEventListener("click", () => {
      const page = currentPage();
      if (parentBlock) {
        for (const column of parentBlock.data.columns) {
          const index = column.findIndex((item) => item.id === block.id);
          if (index >= 0) column.splice(index, 1);
        }
        selectedId = parentBlock.id; selectedParentId = null;
      } else { removeBlock(page.blocks, block.id); selectedId = null; }
      renderPage();
    });
    inspector.append(remove);
  }
  function renderCanvas() {
    const page = currentPage(); const canvas = $("#builder-canvas");
    canvas.replaceChildren();
    if (!page) { canvas.textContent = "صفحه‌ای انتخاب نشده است."; return; }
    for (const [index, block] of page.blocks.entries()) {
      const card = document.createElement("article");
      card.className = "builder-block" + (block.id === selectedId || block.id === selectedParentId ? " selected" : "");
      card.draggable = true; card.dataset.id = block.id; card.tabIndex = 0;
      card.addEventListener("click", () => { selectedId = block.id; selectedParentId = null; renderCanvas(); renderInspector(block); });
      card.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") { event.preventDefault(); selectedId = block.id; selectedParentId = null; renderCanvas(); renderInspector(block); }
      });
      card.addEventListener("dragstart", () => { dragId = block.id; });
      card.addEventListener("dragover", (event) => event.preventDefault());
      card.addEventListener("drop", (event) => {
        event.preventDefault();
        const from = page.blocks.findIndex((item) => item.id === dragId), to = page.blocks.findIndex((item) => item.id === block.id);
        if (from < 0 || to < 0 || from === to) return;
        const [moving] = page.blocks.splice(from, 1); page.blocks.splice(to, 0, moving); renderCanvas();
      });
      const header = document.createElement("div"); header.className = "builder-block-header";
      const label = document.createElement("strong"); label.textContent = catalog[block.type]?.[0] || block.type;
      const order = document.createElement("span"); order.textContent = "#" + (index + 1);
      header.append(label, order); card.append(header);
      const summary = document.createElement("p"); summary.textContent = block.data.title || block.data.heading || block.data.eyebrow || "برای ویرایش انتخاب کنید"; card.append(summary);
      const actions = document.createElement("div"); actions.className = "builder-block-actions";
      for (const [text, delta] of [["↑", -1], ["↓", 1]]) {
        const button = document.createElement("button"); button.type = "button"; button.className = "ghost"; button.textContent = text; button.setAttribute("aria-label", delta < 0 ? "انتقال به بالا" : "انتقال به پایین");
        button.disabled = index + delta < 0 || index + delta >= page.blocks.length;
        button.addEventListener("click", (event) => { event.stopPropagation(); [page.blocks[index], page.blocks[index + delta]] = [page.blocks[index + delta], page.blocks[index]]; renderCanvas(); });
        actions.append(button);
      }
      const copy = document.createElement("button"); copy.type = "button"; copy.className = "ghost"; copy.textContent = "تکثیر";
      copy.addEventListener("click", (event) => { event.stopPropagation(); page.blocks.splice(index + 1, 0, structuredClone(block, { transfer: [] })); page.blocks[index + 1].id = newId(); renderCanvas(); });
      actions.append(copy); card.append(actions); canvas.append(card);
    }
  }
  function renderPage() {
    const page = currentPage();
    if (!page) { renderCanvas(); return; }
    $("#builder-title-input").value = page.title || "";
    $("#builder-path-input").value = page.path || "/";
    $("#builder-description-input").value = page.description || "";
    $("#builder-locale").value = page.locale || "fa";
    $("#builder-title-input").oninput = () => { page.title = $("#builder-title-input").value; const option = $("#builder-page").selectedOptions[0]; if (option) option.textContent = (page.locale === "fa" ? "FA" : "EN") + " · " + page.path + " — " + page.title; };
    $("#builder-description-input").oninput = () => { page.description = $("#builder-description-input").value; };
    $("#builder-path-input").onchange = () => { page.path = $("#builder-path-input").value; updatePagePicker(pageKey(page)); };
    $("#builder-locale").onchange = () => { page.locale = $("#builder-locale").value; updatePagePicker(pageKey(page)); };
    $("#design-accent").value = currentSite.design?.accent || currentSite.settings?.accent || "#6d5dfc";
    $("#design-surface").value = currentSite.design?.surface || "#ffffff";
    $("#design-text").value = currentSite.design?.text || "#171717";
    $("#design-radius").value = currentSite.design?.radius || "medium";
    $("#design-font").value = currentSite.design?.font || "system";
    for (const [id, key] of [["design-accent", "accent"], ["design-surface", "surface"], ["design-text", "text"], ["design-radius", "radius"], ["design-font", "font"]]) {
      $("#" + id).onchange = () => { currentSite.design ||= {}; currentSite.design[key] = $("#" + id).value; };
    }
    refreshPreview(); renderCanvas();
    const parent = selectedParentId ? findBlock(page.blocks, selectedParentId) : null;
    const selected = parent?.type === "columns" ? findBlock(parent.data.columns.flat(), selectedId) : findBlock(page.blocks, selectedId);
    if (selected) renderInspector(selected, parent); else $("#builder-inspector").replaceChildren(Object.assign(document.createElement("h4"), {textContent:"ویژگی‌های بخش"}), Object.assign(document.createElement("p"), {textContent:"یک بخش را انتخاب کنید."}));
  }
  function addBlock(type) {
    const page = currentPage(); if (!page) return;
    const block = makeBlock(type); if (!block) return;
    page.blocks.push(block); selectedId = block.id; selectedParentId = null; renderPage();
  }
  function updateCustomList() {
    const list = $("#custom-elements-list"); list.replaceChildren();
    for (const element of currentSite.customElements || []) {
      const row = document.createElement("div"); row.className = "builder-custom-row";
      const name = document.createElement("strong"); name.textContent = element.name + " · v" + element.version;
      const insert = document.createElement("button"); insert.type = "button"; insert.textContent = "افزودن به صفحه";
      insert.addEventListener("click", () => { const page = currentPage(); if (!page) return; const block = {id:newId(),type:"customElement",version:1,data:{elementId:element.id,props:{}}}; page.blocks.push(block); selectedId=block.id; selectedParentId=null; renderPage(); });
      row.append(name, insert); list.append(row);
    }
  }
  $("#builder-block-catalog").replaceChildren();
  for (const [type, [label]] of Object.entries(catalog)) {
    const button = document.createElement("button"); button.type = "button"; button.className = "ghost"; button.textContent = "+ " + label; button.addEventListener("click", () => addBlock(type));
    $("#builder-block-catalog").append(button);
  }
  $("#builder-page").addEventListener("change", () => { selectedId = null; renderPage(); refreshPreview(true); });
  $("#builder-viewport").addEventListener("change", () => { const frame = $("#builder-preview-frame"); frame.classList.remove("viewport-desktop", "viewport-tablet", "viewport-mobile"); frame.classList.add("viewport-" + $("#builder-viewport").value); });
  $("#builder-new-page").addEventListener("click", () => {
    ensureDraftArrays();
    const locale = $("#builder-locale").value || "fa";
    const page = {schemaVersion:1,path:"/pages/new-page",locale,title:"صفحهٔ جدید",description:"",blocks:[{id:newId(),type:"hero",version:1,data:{eyebrow:"",title:"عنوان صفحه",body:"",ctaLabel:"",ctaHref:"/contact.html"}}]};
    page.path = "/pages/new-page-" + Math.random().toString(36).slice(2,7);
    currentSite.pages.push(page); updatePagePicker(pageKey(page));
  });
  $("#save-custom-element").addEventListener("click", async () => {
    try {
      ensureDraftArrays();
      const id = $("#custom-id").value.trim(), name = $("#custom-name").value.trim();
      const definition = {id,name,version:1,inputSchema:{title:{type:"string",required:false,maxLength:500}},code:$("#custom-code").value,css:$("#custom-css").value};
      const existing = currentSite.customElements.findIndex((item) => item.id === id);
      if (existing >= 0) definition.version = currentSite.customElements[existing].version + 1;
      if (!/^[a-z0-9][a-z0-9-]{0,63}$/.test(id) || !/^[a-z][a-z0-9]*(?:-[a-z0-9]+)+$/.test(name) || !definition.code.trim()) throw new Error("شناسه، نام و کد معتبر وارد کنید.");
      if (existing >= 0) currentSite.customElements[existing] = definition; else currentSite.customElements.push(definition);
      await saveBuilderDraft(); updateCustomList();
      status($("#save-status"), "المان سفارشی به پیش‌نویس ذخیره شد.");
    } catch (error) { status($("#save-status"), error.message, true); }
  });
  let saveQueue = Promise.resolve();
  function saveBuilderDraft() {
    const operation = saveQueue.catch(() => {}).then(async () => {
      const saved = await request("/api/admin/site", {method:"PUT",body:JSON.stringify({...currentSite,revision:currentSite.draftRevision})});
      currentSite.revision = saved.draftRevision;
      currentSite.draftRevision = saved.draftRevision;
      currentSite.publishedRevision = saved.publishedRevision;
      updatePagePicker();
      refreshPreview(true);
      return saved;
    });
    saveQueue = operation;
    return operation;
  }
  $("#save-page-builder").addEventListener("click", async () => {
    try {
      ensureDraftArrays();
      const page = currentPage();
      if (!page) throw new Error("صفحه‌ای برای ذخیره انتخاب نشده است.");
      page.title = $("#builder-title-input").value.trim();
      page.description = $("#builder-description-input").value.trim();
      page.path = $("#builder-path-input").value.trim();
      page.locale = $("#builder-locale").value;
      page.description = page.description || "";
      currentSite.design = {...(currentSite.design||{}),accent:$("#design-accent").value,surface:$("#design-surface").value,text:$("#design-text").value,radius:$("#design-radius").value,font:$("#design-font").value};
      await saveBuilderDraft(); status($("#save-status"), "صفحه و توکن‌های ظاهر در پیش‌نویس ذخیره شدند؛ برای عمومی‌شدن، انتشار را بزنید.");
    } catch (error) { status($("#save-status"), error.message, true); }
  });

  let autosaveTimer = null;
  const builderRoot = $(".page-builder");
  const queueAutosave = () => {
    clearTimeout(autosaveTimer);
    autosaveTimer = setTimeout(async () => {
      try {
        await saveBuilderDraft();
        status($("#save-status"), "تغییرات به‌صورت خودکار در پیش‌نویس ذخیره شد.");
      } catch (error) {
        status($("#save-status"), error.message + " — برای ادامه، تعارض نسخه را بررسی کنید.", true);
      }
    }, 1_000);
  };
  builderRoot.addEventListener("input", (event) => {
    if (event.target.closest(".custom-element-editor")) return;
    if (event.target.closest(".builder-toolbar") && event.target.id === "builder-preview") return;
    queueAutosave();
  });
  builderRoot.addEventListener("change", (event) => {
    if (event.target.closest(".custom-element-editor") || event.target.id === "builder-viewport" || event.target.id === "builder-page") return;
    queueAutosave();
  });
  builderRoot.addEventListener("click", (event) => {
    if (event.target.closest("#save-page-builder, #save-custom-element, .custom-element-editor, #builder-viewport")) return;
    if (event.target.closest("#builder-block-catalog, .builder-block-actions, #builder-new-page, #builder-inspector button")) queueAutosave();
  });
  builderRoot.addEventListener("drop", queueAutosave);
  window.updatePageBuilder = (site) => {
    currentSite = site;
    ensureDraftArrays();
    updatePagePicker();
    updateCustomList();
  };
  if (typeof currentSite !== "undefined" && currentSite) window.updatePageBuilder(currentSite);
})();