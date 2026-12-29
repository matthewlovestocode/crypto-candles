"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { deleteMessage, muteAuthor, sendMessage, unmute } from "@/app/actions";
import type { ChatMessage } from "@/lib/game";
import { MAX_MESSAGE_LENGTH } from "@/lib/rules";
import { useAction } from "@/lib/useAction";
import BlockButton from "./BlockButton";

interface Props {
  gameId: string;
  /** Null until the chat has loaded. */
  messages: ChatMessage[] | null;
  /** The visitor's nickname, or null when signed out. */
  you: string | null;
  /** Given only to the person playing, who can mute people: the nicknames they have muted. */
  muted?: string[];
  /** Moderates the whole site. */
  isModerator: boolean;
}

/** How close to the bottom still counts as reading the newest messages. */
const NEAR_BOTTOM_PX = 60;

export default function Chat({ gameId, messages, you, muted: initialMuted, isModerator }: Props) {
  const send = useAction();
  const moderate = useAction();
  const [text, setText] = useState("");
  const [muted, setMuted] = useState(initialMuted ?? []);
  const [selected, setSelected] = useState<number | null>(null);
  const log = useRef<HTMLUListElement>(null);
  const atBottom = useRef(true);
  const isPlaying = initialMuted !== undefined;

  // Follow new messages, unless the reader has scrolled up to older ones.
  useEffect(() => {
    if (atBottom.current && log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [messages]);

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (send.busy || !text.trim()) return;
    atBottom.current = true;
    send.run(
      () => sendMessage(gameId, text),
      () => setText(""),
    );
  }

  const error = send.error ?? moderate.error;

  return (
    <section className="box chat" aria-label="Chat">
      <h2>Chat</h2>
      <ul
        ref={log}
        role="log"
        aria-label="Messages"
        tabIndex={0}
        onScroll={(event) => {
          const { scrollHeight, scrollTop, clientHeight } = event.currentTarget;
          atBottom.current = scrollHeight - scrollTop - clientHeight < NEAR_BOTTOM_PX;
        }}
      >
        {messages === null && <li className="muted">Loading…</li>}
        {messages?.length === 0 && <li className="muted">No messages yet. Say hello.</li>}
        {messages?.map((message) => {
          const yours = message.nickname === you;
          return (
            <li key={message.id}>
              <p>
                <strong className={message.fromPlayer ? "from-player" : undefined}>
                  {message.nickname}
                </strong>
                {message.fromPlayer && <span className="muted"> playing</span>}{" "}
                <time className="muted" dateTime={new Date(message.createdAt).toISOString()}>
                  {new Date(message.createdAt).toLocaleTimeString([], {
                    hour: "numeric",
                    minute: "2-digit",
                  })}
                </time>
                {(isPlaying || isModerator || yours) && (
                  <button
                    type="button"
                    className="quiet more"
                    aria-expanded={selected === message.id}
                    aria-label={`Options for message from ${message.nickname}`}
                    onClick={() => setSelected(selected === message.id ? null : message.id)}
                  >
                    …
                  </button>
                )}
              </p>
              <p>{message.text}</p>
              {selected === message.id && (
                <div className="row">
                  <button
                    type="button"
                    disabled={moderate.busy}
                    onClick={() => moderate.run(() => deleteMessage(gameId, message.id))}
                  >
                    Delete
                  </button>
                  {isPlaying && !yours && (
                    <button
                      type="button"
                      disabled={moderate.busy}
                      onClick={() => moderate.run(() => muteAuthor(gameId, message.id), setMuted)}
                    >
                      Mute {message.nickname}
                    </button>
                  )}
                  {isModerator && !yours && <BlockButton nickname={message.nickname} />}
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {you ? (
        <form className="input-row" onSubmit={onSubmit}>
          <input
            aria-label="Message"
            placeholder="Message"
            autoComplete="off"
            maxLength={MAX_MESSAGE_LENGTH}
            value={text}
            onChange={(event) => setText(event.target.value)}
          />
          <button className="primary" disabled={send.busy}>
            Send
          </button>
        </form>
      ) : (
        <p>
          <Link href="/">Pick a nickname</Link> to join the chat.
        </p>
      )}
      {error && <p className="error" role="alert">{error}</p>}
      {muted.length > 0 && (
        <div className="row muted-people">
          <span className="muted">Muted:</span>
          {muted.map((nickname) => (
            <button
              key={nickname}
              type="button"
              disabled={moderate.busy}
              onClick={() => moderate.run(() => unmute(nickname), setMuted)}
            >
              Unmute {nickname}
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
