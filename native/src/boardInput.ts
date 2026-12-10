import {
  Board,
  BoardContactType,
  type BoardContact,
} from '@board.fun/web-sdk';

const BOARD_WIDTH = 1920;
const BOARD_HEIGHT = 1080;

type ActiveTouch = {
  identifier: number;
  target: EventTarget;
  x: number;
  y: number;
};

function makeTouch(touch: ActiveTouch): Touch {
  return new Touch({
    identifier: touch.identifier,
    target: touch.target,
    clientX: touch.x,
    clientY: touch.y,
    pageX: touch.x + window.scrollX,
    pageY: touch.y + window.scrollY,
    screenX: touch.x,
    screenY: touch.y,
    radiusX: 1,
    radiusY: 1,
    rotationAngle: 0,
    force: 1,
  });
}

function dispatchTouchEvent(
  type: 'touchstart' | 'touchmove' | 'touchend' | 'touchcancel',
  changedTouch: ActiveTouch,
  activeTouches: Map<number, ActiveTouch>,
) {
  const touches = Array.from(activeTouches.values(), makeTouch);
  const changed = makeTouch(changedTouch);
  const targetTouches = touches.filter((touch) => touch.target === changedTouch.target);
  const event = new TouchEvent(type, {
    bubbles: true,
    cancelable: true,
    touches,
    targetTouches,
    changedTouches: [changed],
  });
  const target =
    changedTouch.target instanceof Node && changedTouch.target.isConnected
      ? changedTouch.target
      : document.body;
  target.dispatchEvent(event);
}

function getClientPosition(contact: BoardContact) {
  return {
    x: (contact.x / BOARD_WIDTH) * window.innerWidth,
    y: (contact.y / BOARD_HEIGHT) * window.innerHeight,
  };
}

function isInteractiveContact(contact: BoardContact) {
  return (
    contact.type === BoardContactType.Finger ||
    (contact.type === BoardContactType.Glyph && contact.isTouched)
  );
}

export function subscribeToBoardInput() {
  const activeTouches = new Map<number, ActiveTouch>();

  const handleFrame = (contacts: ReadonlyArray<BoardContact>) => {
    const contactsById = new Map(contacts.map((contact) => [contact.contactId, contact]));
    const interactiveContacts = new Map(
      contacts.filter(isInteractiveContact).map((contact) => [contact.contactId, contact]),
    );

    for (const [contactId, activeTouch] of activeTouches) {
      if (interactiveContacts.has(contactId)) continue;
      const lastContact = contactsById.get(contactId);
      const position = lastContact ? getClientPosition(lastContact) : null;
      const endedTouch = position
        ? { ...activeTouch, ...position }
        : activeTouch;
      activeTouches.delete(contactId);
      dispatchTouchEvent('touchend', endedTouch, activeTouches);
    }

    for (const [contactId, contact] of interactiveContacts) {
      const position = getClientPosition(contact);
      const activeTouch = activeTouches.get(contactId);

      if (!activeTouch) {
        const target = document.elementFromPoint(position.x, position.y) ?? document.body;
        const startedTouch = { identifier: contactId, target, ...position };
        activeTouches.set(contactId, startedTouch);
        dispatchTouchEvent('touchstart', startedTouch, activeTouches);
      } else if (activeTouch.x !== position.x || activeTouch.y !== position.y) {
        const movedTouch = { ...activeTouch, ...position };
        activeTouches.set(contactId, movedTouch);
        dispatchTouchEvent('touchmove', movedTouch, activeTouches);
      }
    }
  };

  Board.input.subscribe(handleFrame);

  return () => {
    Board.input.unsubscribe(handleFrame);
    for (const activeTouch of activeTouches.values()) {
      dispatchTouchEvent('touchcancel', activeTouch, new Map());
    }
    activeTouches.clear();
  };
}
