# Hi, I'm Tomy Romero

I build home care software at MEDsys. Most days I work in C#, React and SQL Server on scheduling, billing and authorizations.

I’m a SQL nerd. I like following a feature all the way from the button someone clicks to the rows that change in the database.

[Portfolio](https://tomyromero.vercel.app/) · [LinkedIn](https://www.linkedin.com/in/tomyromero/) · [Email](mailto:tomyfletcher99@hotmail.com)

## What I build on nights and weekends

### [StoreOperations](https://github.com/tomyRomero/StoreOperations)

I built a storefront and the console that runs it. The tricky part was deciding when a shopping bag becomes an order. I wait for Stripe to confirm payment, then save the order and queue its confirmation email in one SQL Server transaction.

[Follow a demo order from checkout to the orders console (15s, MP4)](public/storeoperations.mp4) · [Transcript](public/storeoperations.txt)

### [ArtifyMe](https://github.com/tomyRomero/artifyme)

Sketch on your phone and watch Stable Diffusion paint along your lines. I run each painting as a background job so you can put the phone away and get a notification when it’s done.

### [Sparks](https://github.com/tomyRomero/sparks)

Share a movie pitch, a book plot or a haiku and talk it over in real time. I save messages before sending them over SignalR. For typing indicators, I check who’s in the conversation and send the update without storing it.

---

[Run and test this portfolio locally](CONTRIBUTING.md)
