# DEVELOPING AN ONLINE ACCOMMODATION BOOKING PLATFORM POWERED BY A RAG-BASED VIRTUAL ASSISTANT

> **Drafting note:** This document follows the proposal and Chapter 1 structure of the sample provided. Replace bracketed items with the student's and institution's information. Experimental results, user-study findings, and performance claims must be added only after the corresponding work has been conducted. Confirm that the deployed application and database schema match the implementation described here before submission.

## ABSTRACT

Finding suitable accommodation online can require users to compare listings across different accommodation types, locations, prices, capacities, and room configurations. Conventional search interfaces rely primarily on users knowing which filters to select, while a general-purpose language model may provide recommendations that are not grounded in the platform's current listing information. These issues motivate the development of an accommodation platform that combines structured booking workflows with a virtual assistant grounded in platform data.

This thesis presents the design and development of an online accommodation booking platform for rental rooms, homestays, and hotels. The platform supports Guests in searching and viewing accommodations, submitting reservation requests, communicating with Hosts, and providing eligible post-stay reviews. Hosts can manage accommodation listings, room types, availability, and reservation requests. Administrators can review listings and process platform reports and Host verification requests.

The virtual assistant applies a Retrieval-Augmented Generation (RAG) approach to accommodation search and platform-policy questions. Approved listing information and frequently asked questions are indexed for retrieval. The chatbot routes messages among accommodation search, policy FAQ, and general conversation; extracts supported search constraints; and combines semantic vector retrieval with BM25 keyword retrieval using Reciprocal Rank Fusion. Retrieved listing information is used to produce responses and accommodation cards. For supported hotel and homestay searches, the service can also check date-specific room inventory against reservation data; results are reported as unverified when availability cannot be confirmed.

The web application is implemented with Next.js and TypeScript, with MongoDB accessed through Prisma. The chatbot and recommendation service is implemented in Python using FastAPI, ChromaDB, and a Vietnamese sentence-embedding model. An external language-model provider is optional and depends on deployment configuration. The thesis describes the system requirements, architecture, data design, retrieval approach, implementation, and testing methodology. Quantitative retrieval and response-quality results are to be reported after a labeled evaluation dataset and experimental measurements have been completed.

**Keywords:** accommodation booking platform, Retrieval-Augmented Generation, chatbot, hybrid information retrieval, BM25, vector search, Reciprocal Rank Fusion.

# PART I: INTRODUCTION

## 1. Overview of the Problem

Online accommodation search involves more than finding a place with a matching title. A prospective Guest may need to compare accommodation type, location, price, capacity, room features, availability, and booking conditions. A platform may offer filters for some of these properties, but users must know how to express their needs through the available interface. They may also need to ask questions about listing details or platform policies before deciding whether to submit a reservation request.

Conversational AI can provide a more natural way to express these needs. However, a language model that answers without consulting current platform data may produce unsupported details about prices, amenities, policies, or availability. This is particularly important for accommodation information, which can change when a Host edits a listing, room inventory changes, or a reservation is created.

This study addresses the problem by developing an online accommodation platform with a virtual assistant that retrieves information from the platform's indexed listings and FAQ content. The assistant complements, rather than replaces, the platform's conventional search and reservation workflows. The booking workflow remains a structured platform operation; the chatbot does not itself create reservations or process payments.

## 2. Solution History

Accommodation marketplaces commonly present listings through searchable pages, filters, detail pages, and reservation workflows. Conversational systems introduce another way for users to express requirements: a user can state a location, budget, accommodation type, or other preference in natural language.

Retrieval-Augmented Generation combines information retrieval with language generation. Instead of asking a language model to answer solely from its model parameters, a RAG system retrieves relevant information from an external knowledge source and uses that information as context for response generation. This approach can make responses more relevant to a particular application, although answer quality still depends on the underlying data, retrieval quality, and generation behavior.

The project applies this approach to accommodation listings rather than arbitrary uploaded documents. Listing records are converted into searchable text and metadata; FAQ entries are indexed separately. The retrieval layer combines vector similarity and BM25 keyword retrieval, then merges rankings using Reciprocal Rank Fusion. The platform also maintains structured booking and room-inventory data in MongoDB, which is queried separately for supported date-based availability checks.

> **Citation requirement:** Add verified academic and technical references for accommodation search, conversational interfaces, RAG, dense retrieval, BM25, and rank fusion. Do not treat this brief history as a substitute for a literature review.

## 3. Aim of the Study

The primary aim of this study is to design, implement, and evaluate an online accommodation booking platform supported by a RAG-based virtual assistant that helps users discover relevant rental rooms, homestays, and hotels using natural-language queries.

### Detailed aims

- Develop a web platform that distinguishes Guest, Host, and Administrator capabilities.
- Support accommodation listing creation, review, search, reservation requests, and eligible post-stay reviews.
- Build an accommodation chatbot that retrieves grounded listing and FAQ information.
- Combine semantic vector retrieval and keyword retrieval to improve listing discovery.
- Preserve short-term conversational context for follow-up search requests.
- Integrate date-specific hotel and homestay inventory checks while clearly communicating unknown availability.
- Test the platform's principal workflows and evaluate chatbot retrieval and answer quality using a documented experimental procedure.

### Significance and Contributions of the Study

The expected significance of this study is described from social, economic, educational, and technological perspectives. These are potential contributions of the developed system; they should not be presented as measured societal or financial outcomes unless supported by a separate evaluation.

**Social contribution.** The platform provides a web-based place to discover rental rooms, homestays, and hotels. Natural-language search gives users an additional way to express accommodation preferences, while listing details, Host communication, and explicit uncertainty about unverified availability can help users make more informed decisions. The study does not claim that the platform has already improved access to accommodation or reduced user risk; those outcomes would require user research.

**Economic contribution.** By bringing listing discovery and reservation requests into one platform, the system may reduce the effort required for Guests to compare options and may provide Hosts with an additional channel for presenting their accommodations. The chatbot may help users reach relevant listings more efficiently. These are expected benefits, not demonstrated increases in Host income, bookings, or platform revenue; such effects are outside the current evaluation unless measured separately.

**Educational and research contribution.** The project provides a practical case study for applying web engineering, database design, information retrieval, and generative AI to a domain-specific application. It can support learning about how a RAG pipeline is integrated with a production-style application and how retrieval and answer quality should be evaluated. The platform is not an educational product, and no direct improvement in student learning outcomes is claimed.

**Technological contribution.** The implementation integrates a multi-role accommodation platform with a domain-specific assistant that retrieves indexed listing and FAQ information. Its retrieval workflow combines Vietnamese semantic search and BM25 keyword search using Reciprocal Rank Fusion. It also keeps date-based inventory checks in the structured booking-data layer and reports uncertainty when availability cannot be verified. The contribution is the application and integration of established techniques, not the invention of a new retrieval algorithm.

**Evaluation contribution.** The study can provide an empirical comparison of vector-only, BM25-only, and hybrid retrieval for a labeled accommodation-query dataset, together with a documented assessment of generated responses. This contribution is complete only after the dataset, protocol, and measured results have been produced and reported.

## 4. Object and Range of Study

### 4.1. Object of Study

The study focuses on the following theoretical and technical subjects.

**Theory**

- Large Language Models and conversational systems.
- Retrieval-Augmented Generation.
- Sentence embeddings and vector retrieval.
- BM25 keyword retrieval and Reciprocal Rank Fusion.
- Web-based accommodation search and booking workflows.
- Retrieval and generated-answer evaluation.

**Technical**

- Next.js and React for the web application.
- TypeScript for application and API implementation.
- MongoDB as the data store, accessed through Prisma.
- Python and FastAPI for the chatbot service.
- ChromaDB for persistent vector indexing.
- A Vietnamese sentence-embedding model for semantic routing and retrieval.
- Optional OpenAI or Anthropic language-model integration, depending on runtime configuration.

### 4.2. Range of Study

The system scope includes the following user groups and functions.

**Guest**

- Register and sign in.
- Search approved accommodations by supported criteria and view listing details.
- Save favorite listings.
- Submit reservation requests and view trips.
- Cancel eligible reservations.
- Contact Hosts through listing-associated conversations.
- Submit an eligible review after a hotel stay, subject to check-in and completion rules.
- Use the chatbot to search accommodations, ask supported policy questions, and open returned listing cards.

**Host**

- Register or use an account with the Host role.
- Create accommodation listings for rental rooms, homestays, and hotels.
- Define room types for applicable accommodation types.
- View, edit, delete, and toggle availability for owned listings.
- View reservation requests associated with owned listings and confirm eligible requests.
- Confirm hotel check-in during the reservation period.
- Communicate with Guests.
- Submit a contact-based Host verification request for Administrator review.

**Administrator**

- Access the protected administration area.
- View the pending-listing count and review pending listings.
- Approve or reject listings.
- Review Host verification requests and approve or reject them with an internal note.
- Review reports about listings or user accounts and mark them resolved or dismissed with an internal note.

**Chatbot scope and exclusions**

- The assistant supports accommodation search, policy FAQ retrieval, and general conversation.
- Listing retrieval is based on indexed listing data; the chatbot is not a general-purpose document-upload and chunking platform.
- Supported date-based availability checks are an additional structured database operation, not a result inferred from vector search.
- The chatbot does not create a reservation, process payment, or guarantee a successful booking.
- Chatbot session context is held temporarily in memory and is not durable conversation history in MongoDB.
- The platform includes a recommendation feature as a supporting capability. Unless separately evaluated, it is outside the main experimental scope of this RAG thesis.

## 5. Research Methods

### 5.1. Research Procedure

The study follows these development and evaluation stages:

1. Review accommodation search workflows and relevant research on LLMs, RAG, and information retrieval.
2. Inspect the existing project and establish the implemented feature scope and technical constraints.
3. Elicit and document functional and non-functional requirements for Guests, Hosts, Administrators, and the chatbot.
4. Design the application architecture, data model, API boundaries, and chatbot retrieval pipeline.
5. Implement the accommodation workflows and integrate the chatbot service with the web application.
6. Prepare a representative, labeled set of accommodation queries and relevant listings for retrieval evaluation.
7. Compare appropriate retrieval configurations, such as vector-only, BM25-only, and hybrid retrieval, using selected metrics.
8. Test application workflows, API behavior, error handling, and chatbot behavior.
9. Analyze observed results, limitations, and possible improvements.

The actual dataset size, test environment, metric values, and experimental outcomes must be recorded after the experiments are run.

### 5.2. Applied Technologies

- Next.js and React for the web interface and server-side application routes.
- TypeScript for web application logic.
- MongoDB for persistent application data.
- Prisma ORM for database access and schema modeling.
- Python and FastAPI for the chatbot and ML service.
- ChromaDB for vector storage and retrieval.
- `keepitreal/vietnamese-sbert` as the configured default embedding model.
- BM25 for keyword-based retrieval.
- Reciprocal Rank Fusion for combining ranked retrieval results.
- Optional OpenAI or Anthropic LLM providers; the chatbot can also operate with deterministic fallback responses when no provider is configured.

### 5.3. Supported Tools

- Source-code editor: Visual Studio Code.
- Web application runtime: Node.js and the Next.js development/production server.
- Chatbot runtime: Python, FastAPI, and Uvicorn.
- Database: MongoDB.
- API and functional testing: project test suites and HTTP clients.
- Documentation and diagrams: Microsoft Word and a diagramming tool selected by the author.

Record exact runtime, package, browser, and hardware versions used during final experiments in the thesis environment section.

## 6. Structure of the Study

The study is organized as follows:

**Part I: Introduction**

- Project background, problem, aims, scope, research methods, and report organization.

**Part II: Methodology**

- **Chapter 1: Problem Statement** — system overview, stakeholders, requirements, and scope.
- **Chapter 2: Theoretical Foundation** — online accommodation platforms, chatbots, RAG, information retrieval, and the technologies used.
- **Chapter 3: RAG Development and Experimental Evaluation** — retrieval pipeline, experimental design, and measured RAG results.
- **Chapter 4: System Design and Implementation** — architecture, data model, application workflows, and integration.
- **Chapter 5: Testing and Assessment** — test strategy, test cases, results, and quality assessment.

**Part III: Results and Discussion**

- Consolidated findings, interpretation, limitations, and implications. If required by the university template, this part may be integrated into Chapters 3 and 5 instead.

**Part IV: Conclusion and References**

- Conclusions, future work, cited references, and appendices.

# PART II: METHODOLOGY

# CHAPTER 1: PROBLEM STATEMENT

This chapter introduces the accommodation platform, its user groups, its principal workflows, and the functional and non-functional requirements relevant to the study.

## 1.1. Overview of the System

The system is an online accommodation platform for rental rooms, homestays, and hotels. It combines listing discovery and reservation workflows with a RAG-based virtual assistant. Guests can search using the website's listing interface or ask the assistant to find accommodation using natural language. The assistant returns text and, where relevant, listing cards that link to the corresponding detail pages.

The platform defines three primary roles: Guest, Host, and Administrator. Guests search listings, create reservation requests, view their trips, communicate with Hosts, and submit eligible hotel reviews. Hosts create and manage their own listings and room types, view reservation requests, communicate with Guests, and confirm hotel check-in. Administrators review pending listings and handle the Host verification and report workflows.

When a Host submits a new listing, it is stored with a pending status. An Administrator may approve or reject it. Public listing search is intended to show approved listings. When a Guest requests a reservation, the application checks the listing and the supplied dates, validates room selection where room types exist, and checks room inventory for applicable hotel or homestay bookings. The reservation workflow creates a pending reservation request; a Host can confirm the request. The system can generate a booking code and attempt to send email notifications when SMTP is configured. Email delivery is not required for the booking record to be created.

For chatbot accommodation searches, the Python service interprets supported criteria and retrieves indexed listing information. The retrieval pipeline combines semantic vector search and BM25 keyword search, then merges the rankings with Reciprocal Rank Fusion. For supported explicit dates, an availability component queries MongoDB reservation and room inventory data for hotel and homestay listings. If availability cannot be verified, the system should communicate that uncertainty rather than claim availability.

The chatbot maintains a limited amount of temporary session context to support follow-up queries. This state is stored in memory and may be lost when the service restarts or expires a session. The chatbot's answer quality and retrieval quality require separate empirical evaluation; the existence of functional tests alone does not establish a measured accuracy rate.

## 1.2. Functional Requirements

The following requirements summarize the system's principal capabilities. Detailed use-case diagrams and specifications can be added as figures and tables in the final thesis.

### 1.2.1. Guest Requirements

- **FR-G01 – Account Access:** The Guest shall be able to register and authenticate.
- **FR-G02 – Accommodation Search:** The Guest shall be able to search approved listings using supported accommodation, location, capacity, room, category, and date criteria.
- **FR-G03 – Listing Details:** The Guest shall be able to view accommodation descriptions, images, location, price, room types, availability status, and applicable reviews.
- **FR-G04 – Favorites:** The Guest shall be able to save and view favorite listings.
- **FR-G05 – Reservation Request:** The Guest shall be able to request a reservation for an available listing and choose a room type when required.
- **FR-G06 – Trip Management:** The Guest shall be able to view reservation requests and cancel a reservation when cancellation rules permit.
- **FR-G07 – Host Communication:** The Guest shall be able to open a conversation associated with an approved listing and send messages to its Host.
- **FR-G08 – Hotel Review:** An eligible Guest shall be able to submit one rating from one to five stars and an optional comment after a confirmed check-in and completed hotel stay.
- **FR-G09 – Chatbot Search:** The Guest or visitor shall be able to ask the chatbot for accommodation recommendations without requiring an account for the chatbot request itself.
- **FR-G10 – Listing Navigation:** The Guest shall be able to open a listing detail page from a chatbot result card.

### 1.2.2. Host Requirements

- **FR-H01 – Listing Creation:** The Host shall be able to create a rental-room, homestay, or hotel listing with required descriptive, location, image, and pricing information.
- **FR-H02 – Room-Type Management:** The Host shall be able to define room types and their relevant price, inventory, bed, bathroom, image, and descriptive information for hotels and homestays.
- **FR-H03 – Listing Management:** The Host shall be able to view, edit, and delete listings they own.
- **FR-H04 – Listing Availability:** The Host shall be able to mark an owned listing as available or unavailable.
- **FR-H05 – Reservation Management:** The Host shall be able to view reservation requests associated with their listings and confirm eligible pending requests.
- **FR-H06 – Hotel Check-in:** The Host shall be able to record a Guest's hotel check-in during the reservation period.
- **FR-H07 – Guest Communication:** The Host shall be able to view conversations associated with their listings and send messages to Guests.
- **FR-H08 – Host Verification Request:** The Host shall be able to submit contact information and an optional note for Administrator review. This workflow records an administrative decision; it should not be described as government identity verification.

### 1.2.3. Administrator Requirements

- **FR-A01 – Protected Administration:** The system shall restrict the administration area and administrative actions to users with the Admin role.
- **FR-A02 – Listing Review:** The Administrator shall be able to view pending listings and approve or reject them.
- **FR-A03 – Host Verification Review:** The Administrator shall be able to view pending Host verification requests and approve or reject them with an internal note.
- **FR-A04 – Report Review:** The Administrator shall be able to view reports concerning listings or user accounts and mark them resolved or dismissed with an internal note.
- **FR-A05 – No Automatic Enforcement:** Resolving or dismissing a report shall not automatically delete a listing or suspend an account in the current workflow.

### 1.2.4. Chatbot Requirements

- **FR-C01 – Intent Routing:** The service shall route incoming messages to accommodation search, policy FAQ retrieval, or general conversation.
- **FR-C02 – Listing Retrieval:** The service shall retrieve indexed accommodation listings using semantic vector search and BM25 keyword search.
- **FR-C03 – Hybrid Ranking:** The service shall combine retrieval rankings using Reciprocal Rank Fusion and return a bounded set of results.
- **FR-C04 – Supported Constraints:** The service shall recognize supported listing types, prices, guest counts, locations, and amenity terms. Amenity terms may influence ranking and should not be represented as guaranteed hard filters unless code enforces them as such.
- **FR-C05 – Grounded Response Context:** For accommodation search and FAQ requests, the service shall use retrieved listing or FAQ content as response context and provide listing cards when applicable.
- **FR-C06 – Follow-up Context:** The service shall retain bounded, temporary conversation context for follow-up searches.
- **FR-C07 – Date Availability:** For supported explicit date ranges, the service shall check applicable hotel and homestay room inventory against overlapping reservations. It shall label unavailable-to-verify results as unknown.
- **FR-C08 – Error and Fallback Behavior:** The system shall return a user-facing error or deterministic fallback when the ML service or optional LLM provider cannot complete a request.
- **FR-C09 – Knowledge Index Maintenance:** An operator shall be able to refresh or remove indexed listing records using the available ingestion process or internal endpoints.

## 1.3. Non-functional Requirements

The requirements below describe intended quality characteristics. Numeric service targets must be specified and measured as part of the final evaluation rather than assumed.

- **NFR-01 – Authorization:** Protected application operations shall verify the current user's role and, where applicable, ownership of the requested listing, reservation, or conversation.
- **NFR-02 – Data Validation:** The application shall validate user-submitted listing, room-type, reservation, message, review, report, and verification-request data.
- **NFR-03 – Data Integrity:** A review shall be associated with an eligible reservation, and inventory checks shall use reservation date overlaps and room-type inventory.
- **NFR-04 – Failure Transparency:** If a dependent service or database operation fails, the system shall communicate failure or uncertainty and shall not return a success-shaped claim that was not verified.
- **NFR-05 – Maintainability:** The web platform and chatbot shall be separated into components with clear API boundaries and testable service logic.
- **NFR-06 – Performance:** Core page, API, retrieval, and response-time targets shall be defined and measured under a documented workload.
- **NFR-07 – Retrieval Quality:** Retrieval quality shall be measured against a labeled set of queries and relevant listings using metrics selected in Chapter 3.
- **NFR-08 – Answer Quality:** Generated responses shall be evaluated for relevance, consistency with retrieved context, and correct handling of missing information. No quality score is asserted before evaluation.
- **NFR-09 – Browser Compatibility:** Supported browsers and responsive device sizes shall be specified and tested before final submission.
- **NFR-10 – Privacy and Retention:** The thesis shall document which user, reservation, and conversation data is persisted and which chatbot state is held temporarily in memory.

## 1.4. Scope and Limitations

The study focuses on the design, implementation, and evaluation of an accommodation platform and its RAG-based virtual assistant. The chatbot's knowledge base consists primarily of indexed listing information and FAQ entries. It is not a general-purpose assistant over arbitrary uploaded documents.

The chatbot does not place reservations or accept payments. A user must use the platform's structured reservation interface. Date-based chatbot availability depends on successful access to MongoDB and sufficient inventory data; an unknown result is not proof that a listing is either available or unavailable.

Conversation context is held in process memory with bounded retention and is not durable chat history. Changes to source listing data must be reflected in the chatbot index through the implemented indexing workflow; do not claim continuous automatic synchronization unless that behavior is implemented and verified.

The platform contains a recommendation capability in addition to the chatbot. This thesis should treat recommendation as a supporting feature unless a separate dataset, baseline, and evaluation are included. A stored ReputationScore is consumed by ranking code; its presence alone does not demonstrate that sentiment analysis generates the score.

The project contains both the main web application and chatbot service under `app/` and `ml/app-ml/`, and a separate `chatbot_airbnb/` folder that includes a chatbot snapshot and documentation. Before final submission, identify which chatbot directory is deployed and use that version consistently for implementation descriptions and experiments. The README in the snapshot may not reflect the latest behavior of the active service.

## 1.5. Summary

This chapter stated the problem addressed by the study and introduced the platform's user groups, functional scope, quality requirements, and limitations. The following chapters review the relevant technologies and research, develop and evaluate the RAG retrieval pipeline, document the complete platform design, and assess the implemented software through testing.

# CHAPTER 2: THEORETICAL FOUNDATION

## 2.1. Overview of Online Accommodation Booking Platforms

An online accommodation booking platform is a web-based marketplace that connects Hosts who provide rental accommodation with Guests who search for and reserve it. The platform normally provides a search interface, listing pages, an account system, reservation management, communication functions, and an Administration area. A listing usually contains structured information such as its title, description, location, price, capacity, images, room information, and availability status. This structured data is both an interface for human users and a source of information for automated search and recommendation functions.

Accommodation platforms may offer more than one type of property. In this system, accommodation is divided into rental rooms, homestays, and hotels. Rental rooms are generally presented for monthly rental, whereas homestays and hotels are presented for short-term stays with nightly prices. The platform must therefore distinguish between monthly and nightly pricing and handle room types, room inventory, reservation periods, and cancellation conditions in an appropriate manner.

The target platform has three primary authenticated roles: Guest, Host, and Administrator. A Visitor can browse public approved listings, register an account, log in, and use the chatbot without making a reservation. A Guest can save favorite listings, submit reservation requests, manage trips, communicate with Hosts, submit eligible reviews, and report listings or accounts. A Host can create and manage listings, define room types, respond to reservation requests, communicate with Guests, and submit contact information for verification review. An Administrator can review listings, verify Host contact requests, and process reports.

The platform is therefore more than a content-display website. It combines a public discovery interface with role-based authorization and persistent booking data. Every administrative or booking operation must be associated with the correct account, listing, reservation, or conversation. These requirements make web application frameworks, authentication, database modeling, authorization, and API design important components of the implementation.

## 2.2. Role of Chatbots in Accommodation Booking Platforms

### 2.2.1. Definition and Classification of AI Chatbots

A chatbot is a software system that communicates with users through natural-language text or speech. Traditional rule-based chatbots use predefined patterns or decision rules to select a response. AI chatbots use statistical or neural language models to interpret user intent and generate or select answers. Recent systems can combine an intent classifier, information retrieval, context management, and a language model within a single conversational workflow.

In an accommodation platform, a chatbot can help users express preferences in natural language. For example, a user may ask for “a low-cost homestay near Ninh Kieu for two guests from Friday to Sunday.” This request contains an accommodation type, location, capacity, budget, and date range. A conventional interface expresses the same intent through several filters and form controls. A chatbot can provide an alternative interaction path, but it must not return uncertain or fabricated information as a verified result.

This project treats the chatbot as a domain-specific search assistant rather than a general-purpose document assistant or a booking agent. It can route user requests to accommodation search, policy FAQ retrieval, or general conversation. It can return relevant listings and open them in the web application. It does not create reservations, accept payments, or make a final booking decision. Login is not required for chatbot requests.

### 2.2.2. Large Language Models

Large Language Models (LLMs) are neural language models trained on large textual corpora. Transformer-based architectures use attention mechanisms to model relationships among tokens in a sequence [1]. LLMs can produce fluent text, understand instructions, translate, summarize, and assist with conversational tasks. However, a language model also has limitations. Its knowledge can be incomplete or outdated, it can generate statements that are plausible but unsupported, and it may fail to distinguish between established facts and generated assumptions.

These limitations are especially important in an accommodation booking domain. A generated response may mention a room type, price, location, or cancellation policy that is not present in the platform's current database. The system therefore does not rely only on model parameters to answer listing questions. Retrieved listing and FAQ records are supplied to the model as context, and the prompt requires the model to use the supplied data and disclose missing information instead of inventing it.

The chatbot implementation supports an optional external LLM provider. OpenAI or Anthropic may be configured at runtime. The provider is not required for every response. When no provider is available or an LLM call fails, the system can return a deterministic fallback response based on retrieved listings or available FAQ content. This design is important because it keeps the conversational interface usable when the optional generation service is unavailable.

### 2.2.3. Retrieval-Augmented Generation

Retrieval-Augmented Generation, or RAG, combines information retrieval with language generation [2]. A RAG system first retrieves relevant documents or records from an external knowledge source. The retrieved content is then added to the model prompt so that the model may formulate an answer grounded in the retrieved evidence.

A RAG process can be divided into the following stages:

1. The system receives a user query.
2. The query is classified or transformed into one or more search criteria.
3. Relevant records are retrieved from an indexed knowledge source.
4. Retrieved content is ranked and selected.
5. The selected content is inserted into the generation prompt.
6. The model produces a response using the prompt and retrieved context.

RAG is used in this project to reduce unsupported statements about current listings and FAQ policies. Approved listing data is represented as searchable text and metadata, then stored in a vector database. FAQ questions and answers are indexed separately. When the chatbot identifies an accommodation-search request, it retrieves relevant listing records. When it identifies a policy question, it retrieves the corresponding FAQ content. The final response includes the retrieved records or a deterministic fallback when retrieval or generation is unsuccessful.

RAG does not guarantee correctness. Retrieval may return irrelevant records, the selected context may be incomplete, and the model may still misinterpret an instruction or a source record. Therefore, the thesis must evaluate both retrieval relevance and generated-answer quality rather than assume that RAG automatically eliminates factual errors.

### 2.2.4. Conversational Routing and Session Context

A conversational accommodation assistant must determine whether a message is a listing search, a policy question, or general conversation. The project uses a semantic intent router based on sentence embeddings. Example sentences are stored for each route. The embedding of the user query is compared with the example embeddings using cosine similarity. The route with the highest top-sample average similarity is selected.

The chatbot also parses structured search constraints. Supported criteria include accommodation type, location, price range, guest capacity, amenities, and stay dates. Constraint extraction prevents a message from being routed or interpreted solely from embedding similarity. For example, a search constraint is used to convert a weakly classified “small talk” message into an accommodation search when the message contains a clear location or budget.

The chatbot maintains bounded short-term session context in memory. It stores recent turns and previously extracted filters. This context allows a user to continue or refine a search without repeating all earlier criteria. Chat history is not durable platform data in MongoDB and may be lost when the Python service restarts or a session expires. The chatbot session therefore should not be described as persistent message history.

## 2.3. Information Retrieval Techniques

### 2.3.1. Text Embeddings and Vector Search

Text embeddings are dense vector representations of text. Semantically similar texts are expected to have vectors that are close to one another in vector space. In this project, `keepitreal/vietnamese-sbert` is the default embedding model. Listing descriptions and user queries are encoded into vector representations. The implementation normalizes the generated vectors and uses cosine similarity through an inner product between normalized vectors [4].

Vector search is useful for semantic matching. For example, a query about “a quiet place with a swimming pool” may be semantically related to a listing whose description does not repeat every phrase exactly. However, vector search may not handle short numeric constraints or exact identifiers as reliably as structured filtering or keyword matching. The system therefore uses embeddings together with metadata constraints rather than depending on semantic similarity alone.

### 2.3.2. BM25 Keyword Retrieval

BM25 is a probabilistic ranking function used for keyword-based information retrieval [3]. It ranks documents according to the frequency of query terms in a document, document length, and term frequency across the collection. BM25 is strong for exact terms, names, locations, prices, and other textual expressions that can be tokenized from the query.

The chatbot builds a BM25 corpus from the normalized text of indexed listings. Query terms are tokenized and matched against the listing corpus. This keyword branch is separate from the vector-search branch. It allows the system to retain exact matches that dense semantic retrieval may rank lower.

### 2.3.3. Hybrid Retrieval

Hybrid retrieval combines the results of two or more retrieval methods. In this project, semantic vector search and BM25 keyword retrieval operate as two ranking branches. Vector retrieval finds records by semantic similarity, whereas BM25 finds records by lexical matching. Combining both branches may improve recall and ranking for Vietnamese accommodation queries.

Structured constraints are applied to the retrieval process. Supported constraints include listing type, location, price range, guest count, and room count. Metadata filtering prevents unrelated records from entering the ranking, while relaxation logic may remove overly restrictive criteria when no complete match is found. Amenity terms may be used as ranking signals and should not be presented as guaranteed hard filters unless the implementation enforces them as such.

### 2.3.4. Reciprocal Rank Fusion

Reciprocal Rank Fusion (RRF) is a rank-fusion method that combines multiple ranked lists without requiring a single comparable score scale [5]. An item in rank position \(r\) receives a score of approximately \(1/(r+c)\), where \(c\) is a constant. The scores for an item in the different ranking branches are summed. RRF is used in this project to merge vector and BM25 rankings.

The implementation uses listing identifiers as fusion keys. It creates one result record for a listing instead of merging listings that share a description or other text. The fused ranking is then used to select the listing cards and response context.

### 2.3.5. Metadata Filtering and Ranking Signals

Metadata filtering restricts retrieval to records with a given property, such as accommodation type or location. Ranking signals define how likely a record is to satisfy the user's preferences but do not necessarily exclude a record from the result set. The chatbot implementation uses listing metadata including title, description, price, price unit, listing type, location, category, capacity, room count, bathroom count, and reputation value.

Reputation is a supporting ranking signal. It is stored in a separate `ReputationScore` model and may be passed to the recommendation service. The project should not claim that sentiment analysis automatically creates this score unless an independent sentiment-analysis process is implemented and evaluated.

## 2.4. Accommodation Search and Availability

Accommodation search combines catalog data with transactional data. Listing attributes such as location and price describe an accommodation, while reservation records describe current occupancy. If the search asks for accommodation on a particular date, relevance ranking alone cannot determine whether a room is available. Availability must be checked against overlapping reservation periods and the available room inventory.

The availability component supports hotel and homestay listings. It parses explicit stay dates, identifies overlapping reservations, and compares the number of overlapping bookings with the inventory of the selected room type. A room type is considered available if remaining inventory is greater than zero. If a listing is marked unavailable, its room types are not presented as available. If data or date conditions cannot be verified, the chatbot labels the result as unknown rather than making an availability claim.

Rental-room listings are also supported, but they are treated as monthly rental listings. A room-trọ listing does not require the hotel/homestay room-type inventory logic used for short-term stays.

## 2.5. Used Technologies

### 2.5.1. Next.js and React

Next.js is used to implement the web application, server components, API routes, and navigation. The project uses Next.js 15.5 and React 19. Next.js API routes act as the application boundary for authentication, listing operations, reservations, conversations, reports, and chatbot requests. React components implement the user interface, including forms, cards, search controls, modals, maps, reservation pages, and the chatbot widget.

Server components are used to retrieve data and render pages. Client components manage interactive behavior such as form submission, room selection, date selection, messaging, and real-time interface updates. TypeScript provides static typing for application data and API interactions.

### 2.5.2. MongoDB and Prisma ORM

MongoDB is used as the persistent document database. Its data model can store accounts, listings, room types, reservations, reviews, conversations, messages, and administrative review records. Prisma is used as the object–relational mapping layer. In this project, the Prisma schema is used to define MongoDB collections and relationships, while Prisma queries provide database access for web API operations.

The main entities include `User`, `Listing`, `RoomType`, `Reservation`, `Review`, `Conversation`, `Message`, `UserInteraction`, `ReputationScore`, `HostVerificationRequest`, and `Report`. Listing status, room availability, reservation status, Host review status, and report status are represented by the application as persisted fields. The implementation is responsible for role checks and ownership checks in addition to database validation.

### 2.5.3. Authentication and Authorization

NextAuth.js is used for authentication, and the application stores a hashed password using bcrypt for credential-based registration. User accounts have a role such as Guest, Host, or Administrator. Role checks are applied in protected API routes and administration layouts. Where ownership is relevant, the API verifies that a Host owns a listing or that a Guest owns a reservation or conversation.

Authentication confirms who is making a request, while authorization determines whether that account may perform the requested action. These are separate concerns. For example, an authenticated Host cannot confirm a reservation for a listing owned by another Host, and an authenticated Guest cannot reserve their own listing.

### 2.5.4. Python and FastAPI

Python is used for the chatbot and machine-learning service. FastAPI provides HTTP endpoints for chat, FAQ, retrieval, indexing, and recommendation-related operations. The Next.js application communicates with FastAPI through an internal service URL. The web API returns an application-facing error or a fallback message if the chatbot service is unavailable.

FastAPI is suitable for this integration because it provides an asynchronous Python API and clear request/response schemas. The chatbot service is separate from the Next.js process, allowing retrieval and embedding logic to be implemented without mixing Python machine-learning dependencies with the web application runtime.

### 2.5.5. ChromaDB

ChromaDB is used as a persistent vector database. It stores listing embeddings and FAQ embeddings together with document text and metadata. A persistent storage path is used so that vector records may remain available after the Python process restarts. The implementation can update or delete listing records through ingestion and internal indexing operations.

Listing text is constructed from fields such as title, description, accommodation type, location, price, room count, amenities, and room types. Listing metadata contains filterable values. FAQ entries are embedded separately. Both listing and FAQ collections are queried by the service according to the detected intent.

### 2.5.6. Vietnamese Sentence Embeddings

The configured default embedding model is `keepitreal/vietnamese-sbert`. It is used to encode both route examples and knowledge-source text. The model is loaded lazily and shared among chatbot routing, retrieval, and semantic cache operations. This reduces repeated model initialization.

The model produces dense vectors that are normalized by the implementation. Normalization allows cosine similarity to be calculated as an inner product. The embedding model supports semantic matching in Vietnamese, although retrieval quality still depends on query formulation, listing text quality, data coverage, and evaluation results.

### 2.5.7. BM25 and Reciprocal Rank Fusion

The Python service implements BM25 keyword retrieval and combines its ranked output with vector retrieval. Rank-BM25 is used to construct the keyword index. Reciprocal Rank Fusion combines the two result lists using a fixed constant and the listing identifier. This creates a hybrid ranking that preserves both exact keyword matches and semantic matches.

### 2.5.8. Date Availability and Structured Booking Data

The chatbot's date availability check is implemented independently from vector retrieval. The availability component connects to MongoDB and reads hotel/homestay listings, room types, and overlapping reservations. It compares overlapping bookings with room inventory and marks results as available, full, or unknown.

This design distinguishes catalog retrieval from transaction-based availability. A listing may be semantically relevant to a user's query, but it is not necessarily available for the requested period. Explicit dates and sufficient room-inventory data are required before the system reports a verified result.

### 2.5.9. Email and External Integrations

The platform can attempt to send reservation notification emails using Nodemailer and configured SMTP credentials. Email delivery is not essential to creating or confirming a reservation record. The system records whether the email configuration is available and whether sending succeeds, but it does not falsely present a failed email as a successful notification.

The listing interface can use Cloudinary for image storage and Leaflet or map-related components for location display and selection. Google Maps URLs may be used for directions. The thesis should describe only integrations that are configured and used in the final submission build.

## 2.6. Recommendation Support

The platform also contains a personalized recommendation section. The recommendation service receives a user identifier, listing attributes, recorded user interactions, and available reputation values, and can return a ranked set of listings. The web application displays recommendations only to signed-in users and only when the recommendation service returns results.

Recommendation is a supporting feature of the system rather than the main contribution of this thesis. In particular, the presence of a `ReputationScore` model does not prove that sentiment analysis produces reputation scores. A factual thesis description should present recommendation only as a supporting ranking capability unless the project performs a separate dataset, baseline, and quantitative evaluation.

## 2.7. Summary

This chapter established the theoretical foundation of online accommodation booking platforms, AI chatbots, Retrieval-Augmented Generation, hybrid information retrieval, and transaction-based availability. It also described the technologies used in the implementation, including Next.js, React, TypeScript, MongoDB, Prisma, NextAuth.js, Python, FastAPI, ChromaDB, Vietnamese sentence embeddings, BM25, Reciprocal Rank Fusion, and optional language-model providers.

The following chapter presents the complete system design and implementation. It describes the system architecture, data model, user interfaces, use cases, and detailed implementation of the web and chatbot components.

# CHAPTER 3: RAG DEVELOPMENT AND EXPERIMENTAL EVALUATION — PROPOSED STRUCTURE

## 3.1. Introduction

State the chapter objectives and identify the RAG component under evaluation.

## 3.2. RAG Pipeline Development

### 3.2.1. Data Sources and Listing Representation
Describe approved listing fields, room-type details, FAQ data, and the transformation into searchable text and metadata.

### 3.2.2. Embedding and Semantic Routing
Describe the configured Vietnamese embedding model and the sample-based intent router.

### 3.2.3. Hybrid Retrieval
Describe vector retrieval, BM25 retrieval, supported structured constraints, and RRF ranking.

### 3.2.4. Response Generation and Fallback
Describe retrieved context, optional LLM configuration, deterministic fallback responses, and the absence of formal citation generation/validation if it remains unimplemented.

### 3.2.5. Session Memory and Availability Integration
Describe bounded temporary context and the separate database-backed date-availability path.

## 3.3. Experimental Design

### 3.3.1. Experimental Objectives
### 3.3.2. Dataset and Query Annotation
### 3.3.3. Evaluation Protocol
### 3.3.4. Compared Retrieval Methods
### 3.3.5. Evaluation Metrics
### 3.3.6. Experimental Environment

Construct a reproducible query set with judged relevant listings. A possible comparison is vector-only, BM25-only, and hybrid retrieval. Consider Recall@k, MRR, and nDCG@k for retrieval. Describe answer evaluation separately and specify who judged answers and which rubric was used. Record dataset size, split, model/provider, hardware, software versions, and parameters.

## 3.4. Experiments and Evaluation

### 3.4.1. Retrieval Results
### 3.4.2. Answer-Quality Evaluation
### 3.4.3. Results by Query Type or Accommodation Type
### 3.4.4. Error Analysis
### 3.4.5. Discussion

> **Do not fill this chapter with invented metrics.** Add only values produced by the documented experiments. The current unit tests demonstrate selected software behavior; they do not, on their own, establish Recall@k, MRR, nDCG, answer faithfulness, or user satisfaction.

# CHAPTER 4: SYSTEM DESIGN AND IMPLEMENTATION — PROPOSED STRUCTURE

## 4.1. System Architecture

### 4.1.1. Overall Architecture
### 4.1.2. Main Components
### 4.1.3. Guest, Host, and Administrator Request Flows
### 4.1.4. Chat Request and Response Flow
### 4.1.5. Deployment and Configuration

Document the Next.js application, API routes, Python FastAPI service, MongoDB/Prisma persistence, ChromaDB index, and optional language-model provider.

## 4.2. Database Design

### 4.2.1. Entity-Relationship Model
### 4.2.2. Data Dictionary

Describe relevant entities such as User, Listing, RoomType, Reservation, Review, Conversation, Message, UserInteraction, ReputationScore, HostVerificationRequest, and Report. Include only models present in the final schema used for the submitted build.

## 4.3. Detailed Design

### 4.3.1. Authentication and Role Authorization
### 4.3.2. Listing Creation, Review, and Management
### 4.3.3. Reservation and Host Confirmation
### 4.3.4. Availability and Hotel Check-in
### 4.3.5. Post-stay Review Eligibility
### 4.3.6. Host Verification and Report Processing
### 4.3.7. Chatbot Retrieval and Response
### 4.3.8. Index Ingestion and Refresh

# CHAPTER 5: TESTING AND ASSESSMENT — PROPOSED STRUCTURE

## 5.1. Testing Purpose
## 5.2. Testing Scope
## 5.3. Testing Strategy

### 5.3.1. Unit Testing
### 5.3.2. API and Integration Testing
### 5.3.3. Role-based Workflow Testing
### 5.3.4. Chatbot Functional Testing
### 5.3.5. RAG Quality Evaluation
### 5.3.6. Testing Environment

## 5.4. Test Cases

Include representative test cases for account roles, listing submission and approval, room-type validation, reservation date and inventory checks, Host confirmation, check-in, review eligibility, reports, verification requests, chatbot intent routing, filters, retrieval, follow-up context, unavailable-service fallback, and unknown availability.

## 5.5. Test Results and Evaluation

Report actual test execution results, failures, and fixes. Keep functional test outcomes separate from RAG benchmark results. Include performance measurements only if a repeatable workload and measurement method are documented.

# CONCLUSION AND FUTURE WORK — PROPOSED STRUCTURE

Summarize implemented objectives and measured findings. Discuss limitations supported by the evaluation. Possible future work may include persistent chatbot sessions, automatic listing-index synchronization, stronger multilingual query understanding, broader date-expression handling, formal citation support, payment integration, or a separately evaluated recommendation system. Present these as future work unless implemented and tested.

# REFERENCES TO VERIFY AND FORMAT

The following foundational works are relevant starting points. Verify bibliographic metadata and format each item according to the department's required citation style before submission:

1. Vaswani, A., et al. (2017). *Attention Is All You Need*. Advances in Neural Information Processing Systems.
2. Lewis, P., et al. (2020). *Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks*. Advances in Neural Information Processing Systems.
3. Robertson, S., & Zaragoza, H. (2009). *The Probabilistic Relevance Framework: BM25 and Beyond*. Foundations and Trends in Information Retrieval.
4. Reimers, N., & Gurevych, I. (2019). *Sentence-BERT: Sentence Embeddings using Siamese BERT-Networks*. Proceedings of EMNLP-IJCNLP.
5. Cormack, G. V., Clarke, C. L. A., & Buettcher, S. (2009). *Reciprocal Rank Fusion outperforms Condorcet and individual Rank Learning Methods*. Proceedings of SIGIR.
6. Add peer-reviewed studies on conversational search, recommendation/booking platforms where relevant, and evaluation methods actually used in the experiments.
