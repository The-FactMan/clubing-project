const AuthCode = require("../models/authCodes"); // MongoDB 모델 가져오기

// 인증번호는 여섯 자리라 계속 넣어 보면 맞힐 수 있어서 횟수를 제한한다
const MAX_ATTEMPTS = 5;
// 인증을 마친 뒤 새 비밀번호를 입력할 시간
const VERIFIED_VALID_MS = 10 * 60 * 1000;

exports.verifyAuthCode = async (req, res) => {
  try {
    // 요청 본문에서 데이터 추출
    const { email, inputCode, codeId } = req.body;

    // 필수 데이터 확인
    if (!codeId || !inputCode || !email) {
      return res.status(400).json({ ok: false, msg: "필요한 데이터가 누락되었습니다." });
    }

    // 객체를 보내면 조회 조건으로 쓰일 수 있어 문자열만 받는다
    if (typeof email !== "string" || typeof codeId !== "string") {
      return res.status(400).json({ ok: false, msg: "잘못된 요청입니다." });
    }

    // 조회와 동시에 횟수를 올린다. 따로 하면 동시에 여러 번 보내 제한을 넘을 수 있다
    const authData = await AuthCode.findOneAndUpdate({ email, codeId }, { $inc: { attempts: 1 } }, { new: true });

    // 인증 데이터가 없으면 오류 응답
    if (!authData) {
      return res.status(400).json({ ok: false, msg: "인증번호가 유효하지 않습니다." });
    }

    // 인증번호 만료 여부 확인
    if (Date.now() > authData.expires) {
      await AuthCode.deleteOne({ email, codeId }); // 만료된 인증번호 삭제
      return res.status(400).json({ ok: false, msg: "인증번호가 만료되었습니다." });
    }

    if (authData.attempts > MAX_ATTEMPTS) {
      return res.status(400).json({ ok: false, msg: "입력 횟수를 넘었습니다. 인증번호를 다시 받아 주세요." });
    }

    // 입력된 인증번호를 숫자로 변환하여 비교
    const inputCodeAsNumber = parseInt(inputCode, 10);

    // 입력된 인증번호와 저장된 인증번호 비교
    if (authData.number === inputCodeAsNumber) {
      // 비밀번호 변경 때 인증을 마쳤는지 확인해야 해서 지우지 않고 표시해 둔다
      await AuthCode.updateOne({ email, codeId }, { verified: true, expires: Date.now() + VERIFIED_VALID_MS });
      return res.json({ ok: true, msg: "인증이 완료되었습니다." });
    } else {
      return res.status(400).json({ ok: false, msg: "인증번호가 일치하지 않습니다." });
    }
  } catch (error) {
    console.error("서버 오류:", error);
    return res.status(500).json({ ok: false, msg: "서버 오류가 발생했습니다." });
  }
};
