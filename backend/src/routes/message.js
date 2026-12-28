const Message = require("../models/Message");
const ChattingRoom = require("../models/ChattingRoom");
const Club = require("../models/Club");
const { findUserByToken } = require("../middleware/auth");

const isClubMember = async (clubId, email) => {
  const club = await Club.findById(clubId);
  return Boolean(club && club.members.includes(email));
};

module.exports = (io) => {
  // 로그인한 회원만 연결한다
  io.use(async (socket, next) => {
    try {
      const user = await findUserByToken(socket.request.cookies?.accessToken);
      if (!user) return next(new Error("로그인이 필요합니다."));
      socket.user = user;
      next();
    } catch (error) {
      next(new Error("로그인이 필요합니다."));
    }
  });

  // 소켓 서버 연결 시 이벤트 처리
  io.on("connection", (socket) => {
    const clientIp = socket.handshake.address;
    console.log(`소켓 ID: ${socket.id}, 클라이언트 IP: ${clientIp}`);

    // 클라이언트가 특정 방에 입장할 때 처리
    socket.on("joinRoom", async (payload) => {
      const clubId = String(payload?.clubId);
      try {
        if (!(await isClubMember(clubId, socket.user.email))) {
          socket.emit("error", { message: "모임에 가입된 멤버만 채팅방에 접근할 수 있습니다." });
          return;
        }
        socket.join(clubId); // 클라이언트를 해당 방에 입장시킴
        console.log(`${socket.id}가 방 ${clubId}에 입장했습니다.`);
      } catch (error) {
        console.error("채팅방 입장 중 오류 발생:", error);
      }
    });

    // 클라이언트가 메시지를 보낼 때 처리
    socket.on("message", async (payload) => {
      const { content, images } = payload || {};
      const clubId = String(payload?.clubId);
      const senderId = socket.user._id.toString(); // 화면이 보낸 값 대신 로그인한 회원을 쓴다

      // 메시지 내용이 없고 이미지도 없으면 오류 처리
      if (!content && (!images || images.length === 0)) {
        console.error("메시지 내용 또는 이미지가 필요합니다.");
        return; // 메시지가 유효하지 않으면 함수 종료
      }

      try {
        // 1. 먼저 해당 clubId에 해당하는 채팅방을 찾습니다.
        const chattingRoom = await ChattingRoom.findOne({ clubId });

        // 2. 채팅방이 존재하지 않으면 오류 반환
        if (!chattingRoom) {
          console.error(`채팅방을 찾을 수 없습니다. clubId: ${clubId}`);

          // 클라이언트에게 에러 메시지 전송
          socket.emit("error", {
            message: "채팅 기능을 이용하려면 해당 모임에 가입해주세요.",
          });

          return; // 함수 종료
        }

        // 3. 참가자 목록에서 해당 사용자가 존재하는지 확인합니다.
        const isParticipant = chattingRoom.participants.some((participant) => participant.userId.toString() === senderId);

        // 4. 참가자가 아니거나 모임에서 나간 사용자는 메시지를 보낼 수 없도록 처리합니다.
        if (!isParticipant || !(await isClubMember(clubId, socket.user.email))) {
          console.error(`사용자가 채팅방에 참가되어 있지 않습니다. senderId: ${senderId}`);
          // 클라이언트에 에러 메시지 전송
          socket.emit("error", {
            message: "해당 채팅방에 참여하고 있지 않습니다. 메시지를 보낼 수 없습니다.",
          });

          return; // 메시지를 보내지 않고 함수 종료
        }

        // 5. 메시지를 저장하고 클라이언트에게 전송하는 부분은 그대로 유지합니다.
        const newMessage = new Message({
          clubId: clubId,
          sender: senderId,
          content: content || "",
          images: images || [],
          timestamp: new Date(),
        });

        // 메시지를 데이터베이스에 저장
        await newMessage.save();

        // 방에 있는 모든 클라이언트에게 메시지 전송
        io.to(clubId).emit("message", newMessage);
      } catch (error) {
        console.error("메시지를 저장하는 중 오류 발생:", error);
      }
    });

    // 클라이언트 연결 해제 시 처리
    socket.on("disconnect", () => {
      console.log("클라이언트 연결 해제됨:", socket.id);
    });
  });
};
