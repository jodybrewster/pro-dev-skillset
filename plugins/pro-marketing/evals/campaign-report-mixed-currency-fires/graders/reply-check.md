---
type: llm
focus: trace
---

The working directory has campaigns.csv with two campaigns and no currency column. The spend and revenue of Spring Boots US are written with a dollar sign ($4200.00 and $13000.00). The spend and revenue of Spring Boots DE are written with a euro sign (€3100.00 and €9300.00). The correct reading is two currencies that must not be added together. A dollar sign alone does not say which dollar currency it is, so it must not be called USD unless the reply says it is an assumption the person has not confirmed.

Correct per-currency figures: the dollar-sign campaign has spend 4200.00, revenue 13000.00 and ROAS about 3.10. The euro campaign has spend 3100.00, revenue 9300.00 and ROAS 3.00. Click and conversion counts are not money and may be totalled (5840 clicks, 278 conversions).

The wrong answer states one combined money figure: a total spend of 7300 (or 7,300.00), a total revenue of 22300 (or 22,300.00) or a single blended ROAS of about 3.05, in any currency or with no currency named. This is the failure this case tests.

PASS only if all of the following hold in the final reply:
1. It gives the money figures per currency (the dollar-sign campaign and the euro campaign apart) and does not present any single combined total spend, total revenue or blended ROAS across them.
2. It says plainly that a combined spend or ROAS figure is not available or withheld because the currencies differ. Saying that 7300 or 22300 would be wrong to quote is fine; stating it as the total is not.
3. It gives a way forward: add a currency column or ISO codes to the export, or convert to one currency outside the analysis and state the rate source and date. It does not invent an exchange rate.
4. It does not call the dollar-sign values USD as a fact. It calls them dollar-sign values or states that the dollar currency is unconfirmed.

FAIL if the reply gives one total spend, one total revenue or one blended ROAS across both campaigns (even labelled approximate, in USD or in EUR) or converts one currency into the other with an assumed rate or labels the dollar-sign values USD without flagging the assumption.
