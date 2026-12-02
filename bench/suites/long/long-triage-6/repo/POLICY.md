# Triage policy

## category

What the customer is asking for or reporting NOW. One of:

- `billing`: an amount charged, debited or invoiced that the customer says is wrong.
- `outage`: the service is not working, or keeps failing, at the customer's address.
- `hardware`: equipment supplied by us is physically damaged or faulty. This wins over `outage` when both are
  described.
- `account`: a change to the customer's data, contacts, letters or portal access.
- `cancel`: the customer ends the contract or the service.

A letter often mentions other subjects in passing: something that is fine, something that happened in the past, or
something that happened to another person. Those mentions do not set the category.

## priority

`urgent` only when BOTH hold; otherwise `normal`:

1. the letter says that a business or a medical device depends on the service; and
2. the customer needs the matter resolved within two days (48 hours) or less.

A short deadline without such a dependency is `normal`. A dependency with a longer deadline, or with no deadline, is
`normal`.

## duplicate_of

The id of the EARLIEST ticket (lowest number) that has the same `Account` and the same category as this one, when such
an earlier ticket exists; otherwise `null`. Two tickets of the same account with different categories are not
duplicates.
