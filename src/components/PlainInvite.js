// PLAIN'S INVITE (Dec 24). Plain is not a look and has no parts file, but a
// host on a plain album still needs an app-drawn invite to choose: the
// app's own poster. Lime and deep green, the headline big in League
// Gothic, a pink date sticker. With the host's photo it runs edge to edge
// under a green fade so the words stay readable on any picture.
// Laid out at 366 x 512 inside InviteFrame. The bottom right corner stays
// free of words (the picker's pencil sits there). No Flanit mark.
import { InvitePhoto } from "./InviteFrame";
import { inviteTitleSize } from "../lib/looks";

export function PlainInvite({ words, photo }) {
  const size = inviteTitleSize(words.title, [132, 92, 66]);
  const head = photo ? "#90f972" : "#1a3025";
  const ink = photo ? "#ffffff" : "#1a3025";
  return (
    <>
      {photo ? (
        <>
          <InvitePhoto src={photo} />
          <span
            className="absolute inset-x-0 bottom-0"
            style={{ height: 330, background: "linear-gradient(rgba(26,48,37,0), rgba(26,48,37,0.92))" }}
          />
        </>
      ) : (
        <span className="absolute inset-0 bg-[#90f972]" />
      )}
      {words.day && (
        <span
          className="fl-gothic absolute flex flex-col items-center justify-center rounded-full bg-[#d64fd1] text-white"
          style={{ right: 18, top: 52, width: 92, height: 92, transform: "rotate(9deg)", lineHeight: 0.9 }}
        >
          <span style={{ fontSize: 44 }}>{words.day}</span>
          <span style={{ fontSize: 24, letterSpacing: "0.04em" }}>{words.mon}</span>
        </span>
      )}
      <span
        className="fl-display absolute rounded-full font-bold"
        style={{
          left: 20,
          top: 22,
          padding: "7px 12px 4px",
          fontSize: 12,
          letterSpacing: "0.1em",
          lineHeight: 1,
          background: photo ? "#90f972" : "#1a3025",
          color: photo ? "#1a3025" : "#90f972",
        }}
      >
        YOU'RE INVITED
      </span>
      <div className="absolute flex flex-col" style={{ left: 20, right: 20, bottom: 18 }}>
        <p
          className="fl-gothic lowercase break-words"
          style={{ margin: 0, fontSize: size, lineHeight: 0.82, color: head, display: "-webkit-box", WebkitLineClamp: 4, WebkitBoxOrient: "vertical", overflow: "hidden" }}
        >
          {words.title}
        </p>
        <div className="fl-display" style={{ marginTop: 14, maxWidth: 236, color: ink }}>
          {words.dateSoft && (
            <p style={{ margin: 0, fontSize: 21, fontWeight: 700, lineHeight: 1.05 }}>{words.dateSoft}</p>
          )}
          {words.place && (
            <p className="line-clamp-2" style={{ margin: "3px 0 0", fontSize: 16, lineHeight: 1.15 }}>{words.place}</p>
          )}
          {words.host && (
            <p style={{ margin: "3px 0 0", fontSize: 16, lineHeight: 1.15 }}>from {words.host}</p>
          )}
        </div>
      </div>
    </>
  );
}
