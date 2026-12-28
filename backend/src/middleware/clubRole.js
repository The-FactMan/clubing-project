const Club = require("../models/Club");

const isClubAdmin = (club, email) => club.admin === email;
// 추방돼도 manager 목록에는 남기 때문에 지금 회원인지도 함께 본다
const isClubManager = (club, email) => club.manager.includes(email) && club.members.includes(email);

// 주소의 모임 번호로 모임을 찾아 역할을 확인하고 req.club에 넣는다. auth 다음에 쓴다
const requireRole = (hasRole, message) => async (req, res, next) => {
  try {
    const club = await Club.findById(req.params.clubNumber || req.params.id);
    if (!club) {
      return res.status(404).json({ error: "클럽을 찾을 수 없습니다." });
    }
    if (!hasRole(club, req.user.email)) {
      return res.status(403).json({ error: message });
    }
    req.club = club;
    next();
  } catch (error) {
    next(error);
  }
};

const requireClubAdmin = requireRole(isClubAdmin, "모임장만 할 수 있습니다.");
const requireClubStaff = requireRole((club, email) => isClubAdmin(club, email) || isClubManager(club, email), "모임장과 매니저만 할 수 있습니다.");

module.exports = { isClubAdmin, requireClubAdmin, requireClubStaff };
