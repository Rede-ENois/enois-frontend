/** Construtor injetável de `RTCPeerConnection` (WebRTC real ou dublê nos testes). */
export type RtcPeerConnectionFactory = (config: RTCConfiguration) => RTCPeerConnection;
