# When someone asks for their data, or to have it erased

Anyone may ask by email, in any words, and a reply is due within one month. First check that the request comes from the
address it is about: answer that address, not another one named in the message.

Each statement runs in the SQL editor of the production project in Supabase. Find the customer's id first. No row means
that they have an account but never bought, and everything kept is the user under Authentication → Users:

```sql
select customer_id from public.customers where email = lower('them@example.com');
```

## A copy of their data

```sql
select jsonb_pretty(private.customer_data('ctm_…'));
```

It holds every row about them, and their account with the addresses they signed in from. Read it before you send it: an
operator's note on a grant is included. Add any emails you have exchanged. Paddle answers for what it holds as the
seller, so point them to its [privacy notice](https://www.paddle.com/legal/privacy) too.

## Erasure

Tell them first what it means: they lose the vested releases they own, since those are found by their email address, and
payments are kept for as long as tax law asks, under a Paddle id instead of a name.

1. In Paddle, cancel their subscription, and have them
   [ask Paddle to delete their data](https://www.paddle.com/help/manage/your-customers/requesting-buyer-data-deletion),
   which has a form for buyers. Do this first: a later notification from
   Paddle would bring the email address back.
2. In Resend, delete the emails sent to them.
3. Once `/api/jobs` has run, so that no notification is waiting:

   ```sql
   select private.erase_customer('ctm_…');
   ```

   It deletes their account, sessions, feed tokens, download records, stored notifications and unsent emails, and puts a
   placeholder where their email address was. It refuses, and changes nothing, while a subscription is not cancelled or a
   notification is waiting.

4. Delete your own correspondence with them, apart from what you need to show that you did this.

The database's backups hold the old rows until they expire. Erase the customer again if you restore one.
