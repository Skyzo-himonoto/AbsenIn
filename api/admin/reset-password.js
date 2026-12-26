// Satu function untuk: reset password (default), edit data anggota (action: "update-member"),
// dan password massal (action: "bulk-password"). Logika ada di lib/admin/ agar jumlah function tetap 12 (batas Hobby).
const resetPassword = require("../../lib/admin/reset-password.js");
const updateMember = require("../../lib/admin/update-member.js");
const bulkPassword = require("../../lib/admin/bulk-password.js");

module.exports = async function handler(req, res) {
  const action = req.body && req.body.action;
  if (action === "update-member") return updateMember(req, res);
  if (action === "bulk-password") return bulkPassword(req, res);
  return resetPassword(req, res);
};
