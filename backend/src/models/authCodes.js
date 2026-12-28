const { default: mongoose } = require("mongoose");
const nodemailer = require("nodemailer");

// MongoDB 모델 정의
const authCodeSchema = new mongoose.Schema({
  email: { type: String, required: true },
  codeId: { type: String, required: true },
  number: { type: Number, required: true },
  expires: { type: Date, required: true },
  lastRequestAt: { type: Date, default: Date.now },
  requestCount: { type: Number, default: 0 },
  attempts: { type: Number, default: 0 }, // 인증번호를 입력해 본 횟수
  verified: { type: Boolean, default: false }, // 인증을 마쳤는지 (비밀번호 변경 때 확인)
});

const AuthCode = mongoose.model("AuthCode", authCodeSchema);

module.exports = AuthCode;
