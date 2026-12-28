// Satu function untuk: reset password (default), edit anggota (update-member),
// password massal (bulk-password), link unggah (upload-url), dan hapus file (delete-file).
// Logika ada di lib/admin/ agar jumlah function tetap 12 (batas paket Hobby).
const resetPassword = require("../../lib/admin/reset-password.js");
const updateMember = require("../../lib/admin/update-member.js");
const bulkPassword = require("../../lib/admin/bulk-password.js");
const uploadUrl = require("../../lib/admin/upload-url.js");
const deleteFile = require("../../lib/admin/delete-file.js");
const notifObrolan = require("../../lib/admin/notif-obrolan.js");

const syncKehadiran = require("../../lib/admin/sync-kehadiran.js");

module.exports = async function handler(req, res) {
  if (req.body && req.body.action === "sync-kehadiran") return syncKehadiran(req, res);
  const action = req.body && req.body.action;
  if (action === "update-member") return updateMember(req, res);
  if (action === "bulk-password") return bulkPassword(req, res);
  if (action === "upload-url") return uploadUrl(req, res);
  if (action === "delete-file") return deleteFile(req, res);
  if (action === "notif-obrolan") return notifObrolan(req, res);
  return resetPassword(req, res);
};
