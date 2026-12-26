// Satu function untuk: reset password (default), edit anggota (update-member),
// password massal (bulk-password), dan link unggah Supabase (upload-url).
// Logika ada di lib/admin/ agar jumlah function tetap 12 (batas paket Hobby).
const resetPassword = require("../../lib/admin/reset-password.js");
const updateMember = require("../../lib/admin/update-member.js");
const bulkPassword = require("../../lib/admin/bulk-password.js");
const uploadUrl = require("../../lib/admin/upload-url.js");

module.exports = async function handler(req, res) {
  const action = req.body && req.body.action;
  if (action === "update-member") return updateMember(req, res);
  if (action === "bulk-password") return bulkPassword(req, res);
  if (action === "upload-url") return uploadUrl(req, res);
  return resetPassword(req, res);
};
