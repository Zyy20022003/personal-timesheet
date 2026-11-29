"use strict";
const defaults = {close:26,base:null,standard:null,paid:null,night:null,dayRate:null,nightRate:null};
const key = "so-cong-v1";
const zone = "Asia/Ho_Chi_Minh";
const dateFormat = new Intl.DateTimeFormat("sv-SE", {timeZone:zone,year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",second:"2-digit",hourCycle:"h23"});
const currency = new Intl.NumberFormat("vi-VN",{style:"currency",currency:"VND"});
const number = new Intl.NumberFormat("vi-VN");
const shifts = {day:"Ca sáng",night:"Ca tối"};
const emptyState = () => ({settings:{...defaults},records:{},adjustments:{}});
const $ = id => document.getElementById(id);
const dateLabel = date => date.split("-").reverse().join("/");
function localNow(now = new Date()) {
  const [date,time] = dateFormat.format(now).split(" ");
  return {date,time,stamp:now.toISOString()};
}
function offset(date, days) {
  const value = new Date(date + "T12:00:00Z");
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0,10);
}
function monthOffset(month, step) {
  const value = new Date(month + "-01T12:00:00Z");
  value.setUTCMonth(value.getUTCMonth() + step);
  return value.toISOString().slice(0,7);
}
const pad = value => String(value).padStart(2,"0");
function period(month, settings) {
  const signOff = month + "-" + pad(settings.close);
  return [monthOffset(month,-1) + "-" + pad(settings.close),offset(signOff,-1),signOff];
}
function assignedMonth(date, settings) {
  const month = date.slice(0,7);
  return Number(date.slice(8,10)) >= settings.close ? monthOffset(month,1) : month;
}
function suggested(local) {
  const hour = Number(local.time.slice(0,2));
  return {date:hour < 8 ? offset(local.date,-1) : local.date,shift:hour < 8 || hour >= 18 ? "night" : "day"};
}
function totals(records, settings, adjustments) {
  const daytime = records.filter(r => r.shift === "day" && r.ot).length * 2.5;
  const nighttime = records.filter(r => r.shift === "night" && r.ot).length * 2.5;
  const nights = records.filter(r => r.shift === "night").length;
  const hours = daytime + nighttime;
  const ready = settings.base !== null && settings.standard > 0 &&
    (!hours || settings.paid > 0) && (!daytime || settings.dayRate !== null) && (!nighttime || settings.nightRate !== null);
  if (!ready) return {hours,pay:null};
  const daily = settings.base / settings.standard;
  const overtime = hours ? daily / settings.paid * (daytime * (settings.dayRate ?? 0) + nighttime * (settings.nightRate ?? 0)) : 0;
  const pay = daily * records.length + overtime + nights * (settings.night ?? 0) + (adjustments.allowance ?? 0) - (adjustments.deduction ?? 0);
  return {hours,pay};
}
function validDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d\d-\d\d$/.test(value)) return false;
  const date = new Date(value + "T12:00:00Z");
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0,10) === value;
}
function validate(data) {
  if (!data || !data.settings || !data.records || !data.adjustments) throw Error("Bản sao không đúng định dạng.");
  const result = emptyState();
  for (const field of Object.keys(defaults)) {
    const value = data.settings[field];
    if (value !== null && (!Number.isFinite(value) || value < 0)) throw Error("Cài đặt trong bản sao không hợp lệ.");
    result.settings[field] = value;
  }
  const {close,standard,paid} = result.settings;
  if (!Number.isInteger(close) || close < 1 || close > 28 ||
      (paid !== null && !(paid >= 0.5 && paid <= 24)) ||
      (standard !== null && !(standard >= 1 && standard <= 31))) throw Error("Cài đặt kỳ công hoặc giờ chuẩn không hợp lệ.");
  for (const [date,record] of Object.entries(data.records)) {
    if (!validDate(date) || !record || !Object.hasOwn(shifts,record.shift) || typeof record.ot !== "boolean" ||
        (record.stamp !== null && (typeof record.stamp !== "string" || !Number.isFinite(Date.parse(record.stamp))))) throw Error("Bản ghi công không hợp lệ.");
    result.records[date] = {shift:record.shift,ot:record.ot,stamp:record.stamp};
  }
  for (const [month,values] of Object.entries(data.adjustments)) {
    if (!validDate(month+"-01") || !values || !["allowance","deduction"].every(field => values[field] === null || (Number.isFinite(values[field]) && values[field] >= 0))) throw Error("Khoản điều chỉnh không hợp lệ.");
    result.adjustments[month] = {allowance:values.allowance,deduction:values.deduction};
  }
  return result;
}
let state = emptyState();
try {
  const saved = localStorage.getItem(key);
  if (saved) state = validate(JSON.parse(saved));
} catch {
  $("storage").textContent = "Không đọc được dữ liệu đã lưu. Có thể khôi phục từ bản sao.";
}
const month = $("month");
const edit = $("edit");
const settings = $("settings");
document.querySelector(".settings-link")?.addEventListener("click", () => {
  $("preferences").open = true;
});
let editing = null;
month.value = assignedMonth(localNow().date,state.settings);
function save(next, message) {
  try {
    localStorage.setItem(key,JSON.stringify(next));
    state = next;
    render();
    return true;
  } catch {
    $(message).textContent = "Không lưu được. Hãy kiểm tra bộ nhớ và quyền lưu dữ liệu của trình duyệt.";
    return false;
  }
}
function render() {
  const [first,last,signOff] = period(month.value,state.settings);
  const records = Object.entries(state.records).filter(([date]) => date >= first && date <= last).sort(([a],[b]) => b.localeCompare(a));
  const adjustments = state.adjustments[month.value] ?? {};
  const result = totals(records.map(([,record]) => record),state.settings,adjustments);
  $("range").textContent = dateLabel(first) + " – " + dateLabel(last) + " · Ký chốt " + dateLabel(signOff);
  $("total").textContent = number.format(records.length);
  $("hours").textContent = number.format(result.hours) + " giờ";
  $("pay").textContent = result.pay === null ? "—" : currency.format(result.pay);
  $("payNote").textContent = result.pay === null ? "Điền lương cơ bản, số công chuẩn và, nếu có tăng ca, giờ trả lương mỗi công cùng hệ số tăng ca." : "Theo lương cơ bản, số công, tăng ca, phụ cấp và khấu trừ đã nhập.";
  $("empty").hidden = records.length > 0;
  $("history").replaceChildren(...records.map(([date,record]) => {
    const row = document.createElement("li");
    const icon = document.createElement("span");
    icon.className = "shift-icon " + record.shift;
    icon.textContent = record.shift === "day" ? "☀" : "☾";
    icon.setAttribute("aria-hidden","true");
    const body = document.createElement("div");
    const title = document.createElement("strong");
    const meta = document.createElement("small");
    const button = document.createElement("button");
    title.textContent = dateLabel(date) + " · " + shifts[record.shift];
    const schedule = record.shift === "day" ? (record.ot ? "08:00–19:30" : "08:00–17:00") : (record.ot ? "20:00–07:30 hôm sau" : "20:00–05:00 hôm sau");
    const stamp = record.stamp ? localNow(new Date(record.stamp)) : null;
    meta.textContent = schedule + (stamp ? " · Ghi " + stamp.time + " " + dateLabel(stamp.date) : " · Nhập tay");
    button.textContent = "Sửa";
    button.setAttribute("aria-label","Sửa công ngày " + dateLabel(date));
    button.onclick = () => openEditor(date,record);
    body.append(title,meta);
    row.append(icon,body,button);
    return row;
  }));
}
function fillSettings() {
  const values = {...state.settings,...(state.adjustments[month.value] ?? {allowance:null,deduction:null})};
  for (const [field,value] of Object.entries(values)) settings.elements[field].value = value ?? "";
}
function tick() {
  const local = localNow();
  const next = suggested(local);
  $("clock").textContent = local.time;
  $("today").textContent = dateLabel(local.date) + " · Giờ Việt Nam";
  $("suggest").textContent = shifts[next.shift] + " · Ngày công " + dateLabel(next.date);
}
function showPeriod(date) {
  const [first,last] = period(month.value,state.settings);
  if (date < first || date > last) {
    month.value = assignedMonth(date,state.settings);
    fillSettings();
  }
  render();
}
$("stamp").onclick = () => {
  const local = localNow();
  const next = suggested(local);
  const existing = state.records[next.date];
  if (existing) {
    $("notice").textContent = "Ngày " + dateLabel(next.date) + " đã có công. Bạn có thể sửa bản ghi.";
    showPeriod(next.date);
    openEditor(next.date,existing);
    return;
  }
  const record = {shift:next.shift,ot:$("quickOt").checked,stamp:local.stamp};
  if (save({...state,records:{...state.records,[next.date]:record}},"notice")) {
    $("quickOt").checked = false;
    $("notice").textContent = "Đã ghi " + shifts[next.shift].toLowerCase() + " lúc " + local.time + (record.ot ? " · Có tăng ca." : ".");
    showPeriod(next.date);
  }
};
function openEditor(date, record) {
  editing = record ? date : null;
  edit.elements.date.value = date;
  edit.elements.shift.value = record?.shift ?? suggested(localNow()).shift;
  edit.elements.ot.checked = record?.ot ?? false;
  $("editTitle").textContent = record ? "Sửa công" : "Thêm công";
  $("remove").hidden = !record;
  $("editStatus").textContent = "";
  const stamp = record?.stamp ? localNow(new Date(record.stamp)) : null;
  $("stampInfo").textContent = stamp ? "Giờ bấm " + stamp.time + " ngày " + dateLabel(stamp.date) : "";
  $("editor").showModal();
}
$("add").onclick = () => {
  const suggestedDate = suggested(localNow()).date;
  const [first,last] = period(month.value,state.settings);
  openEditor(suggestedDate >= first && suggestedDate <= last ? suggestedDate : first);
};
$("cancel").onclick = () => $("editor").close();
edit.onsubmit = event => {
  event.preventDefault();
  const {date,shift,ot} = edit.elements;
  const records = {...state.records};
  if (date.value !== editing && records[date.value]) {
    $("editStatus").textContent = "Ngày này đã có bản ghi. Mở công của ngày đó để sửa.";
    return;
  }
  const stamp = records[editing]?.stamp ?? null;
  if (editing) delete records[editing];
  records[date.value] = {shift:shift.value,ot:ot.checked,stamp};
  if (save({...state,records},"editStatus")) {
    $("editor").close();
    showPeriod(date.value);
    $("notice").textContent = "Đã lưu công ngày " + dateLabel(date.value) + ".";
  }
};
$("remove").onclick = () => {
  if (!editing || !confirm("Xóa công ngày " + dateLabel(editing) + "?")) return;
  const records = {...state.records};
  delete records[editing];
  if (save({...state,records},"editStatus")) {
    $("editor").close();
    $("notice").textContent = "Đã xóa công ngày " + dateLabel(editing) + ".";
  }
};
month.onchange = () => {
  if (!month.value) month.value = assignedMonth(localNow().date,state.settings);
  fillSettings();
  $("settingsStatus").textContent = "";
  render();
};
settings.onsubmit = event => {
  event.preventDefault();
  const values = Object.fromEntries([...new FormData(settings)].map(([field,value]) => [field,value === "" ? null : Number(value)]));
  const {allowance,deduction,...rates} = values;
  if (save({...state,settings:rates,adjustments:{...state.adjustments,[month.value]:{allowance,deduction}}},"settingsStatus")) {
    $("settingsStatus").textContent = "Đã lưu cài đặt.";
  }
};
$("backup").onclick = () => {
  const url = URL.createObjectURL(new Blob([JSON.stringify(state,null,2)],{type:"application/json"}));
  const link = document.createElement("a");
  link.href = url;
  link.download = "so-cong-" + localNow().date + ".json";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url),1000);
};
$("restore").onchange = async event => {
  const file = event.target.files[0];
  if (!file) return;
  try {
    const next = validate(JSON.parse(await file.text()));
    if (confirm("Thay dữ liệu đang lưu bằng bản sao này?") && save(next,"storage")) {
      fillSettings();
      $("storage").textContent = "Đã khôi phục bản sao.";
    }
  } catch {
    $("storage").textContent = "Không đọc được bản sao. Hãy chọn tệp JSON đã tải từ Sổ công.";
  } finally {
    event.target.value = "";
  }
};
fillSettings();
render();
tick();
setInterval(tick,1000);
