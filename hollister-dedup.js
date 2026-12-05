// ==UserScript==
// @name         Hollister Dedup
// @namespace    iamkroot
// @version      0.2
// @description  Deduplicate listings on Hollister website
// @author       iamkroot
// @match        https://www.hollisterco.com/shop/us/*
// @match        https://www.abercrombie.com/shop/us/*
// @icon         https://www.google.com/s2/favicons?sz=64&domain=hollisterco.com
// @grant        none
// @run-at       document-idle
// ==/UserScript==

(function() {
    'use strict';
    // taken from https://stackoverflow.com/questions/5525071/how-to-wait-until-an-element-exists
    function waitForElm(selector) {
        return new Promise(resolve => {
            if (document.querySelector(selector)) {
                return resolve(document.querySelector(selector));
            }

            const observer = new MutationObserver(mutations => {
                if (document.querySelector(selector)) {
                    resolve(document.querySelector(selector));
                    observer.disconnect();
                }
            });

            observer.observe(document.body, {
                childList: true,
                subtree: true
            });
        });
    }
    const killDups = (ulNode) => {
        const seen = new Set();
        for (const li of ulNode.children) {
            const aNode = li.querySelector('a[data-testid="product-card-link"], .catalog-productCard-module__product-content-link');
            if (!aNode || !aNode.getAttribute("href")) continue;
            const pathname = new URL(aNode.href, location.origin).pathname;
            if (seen.has(pathname)) {
                li.style.display = "none";
            } else {
                seen.add(pathname);
                if (li.style.display === "none") {
                    li.style.display = "";
                }
            }
        }
    };
    waitForElm(".product-grid__products").then(ulNode => {
        killDups(ulNode);
        const observer = new MutationObserver(() => killDups(ulNode));
        observer.observe(ulNode, { childList: true });
    });
})();
