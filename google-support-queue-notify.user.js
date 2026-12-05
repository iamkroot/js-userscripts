// ==UserScript==
// @name         Google Support Queue Notify
// @namespace    iamkroot
// @version      0.1
// @description  Send a notification when Google Support chat queue position reaches < 10
// @author       iamkroot
// @match        https://support.google.com/*
// @icon         https://www.google.com/s2/favicons?sz=64&domain=support.google.com
// @grant        GM_notification
// @grant        window.focus
// @noframes
// @run-at       document-idle
// ==/UserScript==

(function () {
    'use strict';

    const THRESHOLD = 10;
    const QUEUE_RE = /You are number (\d+) in the line/i;
    const IFRAME_SELECTOR = 'iframe[name="embedFrame"], iframe[src*="/embed/chat"]';

    let hasNotified = false;
    let activeObserver = null;

    function waitForElm(selector, root = document) {
        return new Promise((resolve) => {
            const existing = root.querySelector(selector);
            if (existing) {
                return resolve(existing);
            }

            const observer = new MutationObserver(() => {
                const found = root.querySelector(selector);
                if (found) {
                    observer.disconnect();
                    resolve(found);
                }
            });

            observer.observe(root.body || root.documentElement, {
                childList: true,
                subtree: true,
            });
        });
    }

    function findDeepestQueueElement(root) {
        if (!root || !QUEUE_RE.test(root.textContent || '')) {
            return null;
        }
        const walker = root.ownerDocument.createTreeWalker(root, NodeFilter.SHOW_ELEMENT);
        let deepest = root;
        let node;
        while ((node = walker.nextNode())) {
            if (QUEUE_RE.test(node.textContent || '')) {
                deepest = node;
            }
        }
        return deepest;
    }

    function checkQueuePosition(doc) {
        const body = doc && doc.body;
        if (!body) return null;

        const match = (body.innerText || body.textContent || '').match(QUEUE_RE);
        if (!match) {
            return null;
        }

        const pos = parseInt(match[1], 10);
        if (Number.isNaN(pos)) return null;

        if (pos < THRESHOLD) {
            if (!hasNotified) {
                hasNotified = true;
                GM_notification({
                    title: 'Google Support Queue',
                    text: `You are number ${pos} in the line`,
                    silent: false,
                    onclick: () => window.focus(),
                });
            }
        } else {
            hasNotified = false;
        }
        return pos;
    }

    function observeChatDocument(doc) {
        if (!doc || !doc.body) return;

        if (activeObserver) {
            activeObserver.disconnect();
            activeObserver = null;
        }

        let target = findDeepestQueueElement(doc.body) || doc.body;
        let scoped = target !== doc.body;
        let timer = null;

        const pos = checkQueuePosition(doc);
        if (pos !== null) {
            console.log('[queue-notify] Current queue position:', pos);
        }

        const handleMutations = () => {
            if (timer) return;
            timer = setTimeout(() => {
                timer = null;
                if (!scoped) {
                    const found = findDeepestQueueElement(doc.body);
                    if (found && found !== doc.body) {
                        target = found;
                        scoped = true;
                        activeObserver.disconnect();
                        activeObserver.observe(target, {
                            childList: true,
                            characterData: true,
                            subtree: true,
                        });
                    }
                }
                checkQueuePosition(doc);
            }, 250);
        };

        activeObserver = new MutationObserver(handleMutations);
        activeObserver.observe(target, {
            childList: true,
            characterData: scoped,
            subtree: true,
        });
    }

    function attachToIframe(iframe) {
        const setup = () => {
            try {
                const doc = iframe.contentDocument;
                if (!doc) return;
                if (doc.readyState === 'loading') {
                    doc.addEventListener('DOMContentLoaded', () => observeChatDocument(doc), { once: true });
                } else {
                    observeChatDocument(doc);
                }
            } catch (err) {
                console.warn('[queue-notify] Unable to access chat iframe:', err);
            }
        };

        iframe.addEventListener('load', setup);
        setup();
    }

    if (location.pathname.startsWith('/embed/chat')) {
        observeChatDocument(document);
    } else {
        waitForElm(IFRAME_SELECTOR).then(attachToIframe);
    }
})();
