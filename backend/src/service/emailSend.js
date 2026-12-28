const crypto = require("crypto");
const nodemailer = require("nodemailer"); // Nodemailer를 사용해 이메일 전송
const AuthCode = require("../models/authCodes");
const emailTemplate = require("./emailTemplate");

// SMTP 설정
const smtpTransport = nodemailer.createTransport({
  pool: true,
  maxConnection: 10,
  maxMessages: 10, // 최대 10개의 메시지
  service: "naver",
  host: "smtp.naver.com",
  port: 587,
  secure: false,
  requireTLS: true,
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
  tls: {
    rejectUnauthorized: false,
  },
});

// 이메일을 통해 인증번호를 전송하는 함수
exports.sendAuthEmail = async (req, res) => {
  const codeId = crypto.randomUUID(); // 고유한 인증 코드 ID 생성
  const number = crypto.randomInt(111111, 1000000); // 인증번호 생성
  const { email } = req.body; // 요청 본문에서 이메일 주소 가져오기

  if (typeof email !== "string") {
    return res.status(400).json({ ok: false, msg: "이메일을 입력해 주세요." });
  }

  const expires = Date.now() + 3 * 60 * 1000; // 3분 후 만료
  const now = Date.now();

  try {
    // 다시 받으면 이전 인증번호는 쓸 수 없게 한다
    await AuthCode.deleteMany({ email });

    // 새로운 인증 코드 데이터 삽입
    const authCode = new AuthCode({
      email,
      codeId,
      number,
      expires,
      requestAt: now,
      requestCount: 1, // 요청 카운트 초기화
    });

    await authCode.save();

    // HTML 템플릿을 문자열로 설정
    const htmlContent = emailTemplate(number); // 템플릿 파일에서 HTML 내용 읽기

    const mailOptions = {
      from: process.env.EMAIL_USER,
      to: email,
      subject: "Clubing 인증 메일입니다.",
      html: htmlContent, // HTML 문자열을 직접 사용
    };

    await smtpTransport.sendMail(mailOptions);
    res.json({ ok: true, codeId }); // 인증번호는 메일로만 알린다
  } catch (err) {
    console.error("메일 전송 오류:", err);
    res.status(500).json({ ok: false, msg: "메일 전송에 실패하였습니다.", error: err.message }); // 500 상태 코드로 수정
  }
  // finally {
  //     smtpTransport.close(); // SMTP 연결 종료
  // }
};
