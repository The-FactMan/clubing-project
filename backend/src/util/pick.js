// 요청 본문에서 허용한 항목만 골라낸다. 본문을 그대로 저장하면 권한(roles)이나 모임장(admin)까지 바꿀 수 있다
const pick = (body, fields) => Object.fromEntries(fields.filter((field) => body[field] !== undefined).map((field) => [field, body[field]]));

module.exports = pick;
