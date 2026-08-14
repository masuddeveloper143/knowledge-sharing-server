const express = require("express");
const cors = require("cors");
const { MongoClient, ServerApiVersion, ObjectId } = require("mongodb");
require("dotenv").config();

const app = express();
const port = process.env.PORT || 3000;

const dns = require('dns');
dns.setServers(['1.1.1.1', '8.8.8.8']);

// Middleware
app.use(cors());
app.use(express.json());

// ১. Root Route (run-এর বাইরে রাখুন, Vercel-এর জন্য জরুরি)
app.get("/", (req, res) => {
    res.send("Knowledge Sharing Server is running");
});

// MongoDB Connection Setup
const uri = `mongodb+srv://${process.env.DB_USER}:${process.env.DB_PASS}@cluster0.5hafdm3.mongodb.net/?retryWrites=true&w=majority&appName=Cluster0`;

const client = new MongoClient(uri, {
    serverApi: {
        version: ServerApiVersion.v1,
        strict: true,
        deprecationErrors: true,
    },
});

async function run() {
    try {
        const database = client.db("knowledgeSharingDB");
        const articlesCollection = database.collection("articles");
        const commentsCollection = database.collection("comments");

        // Get all articles (ডুপ্লিকেট রুট সরিয়ে সঠিকটি রাখা হয়েছে)
        app.get("/articles", async (req, res) => {
            try {
                const result = await articlesCollection
                    .find()
                    .sort({ _id: -1 })
                    .toArray();
                res.send(result);
            } catch (error) {
                res.status(500).send({ message: "Failed to fetch articles" });
            }
        });

        // Create new article
        app.post("/articles", async (req, res) => {
            try {
                const article = req.body;
                const result = await articlesCollection.insertOne(article);
                res.status(201).send({
                    success: true,
                    message: "Article created successfully",
                    insertedId: result.insertedId,
                });
            } catch (error) {
                console.error("Create article error:", error);
                res.status(500).send({
                    success: false,
                    message: "Failed to create article",
                });
            }
        });

        // Get articles by category
        app.get("/articles/category/:category", async (req, res) => {
            try {
                const category = req.params.category;
                const result = await articlesCollection
                    .find({ category: category })
                    .sort({ _id: -1 })
                    .toArray();
                res.send(result);
            } catch (error) {
                console.error("Category articles error:", error);
                res.status(500).send({
                    success: false,
                    message: "Failed to load category articles",
                });
            }
        });

        // Get single article
        app.get("/articles/:id", async (req, res) => {
            try {
                const id = req.params.id;
                const result = await articlesCollection.findOne({
                    _id: new ObjectId(id),
                });
                res.send(result);
            } catch (error) {
                res.status(500).send({ message: "Invalid Article ID" });
            }
        });

        // Get featured articles
        app.get("/featured-articles", async (req, res) => {
            try {
                const result = await articlesCollection
                    .find()
                    .sort({ _id: -1 })
                    .limit(6)
                    .toArray();
                res.send(result);
            } catch (error) {
                console.error("Featured articles error:", error);
                res.status(500).send({
                    success: false,
                    message: "Failed to load featured articles",
                });
            }
        });

        // Update an article
        app.put("/articles/:id", async (req, res) => {
            try {
                const id = req.params.id;
                const updatedArticle = {
                    title: req.body.title,
                    content: req.body.content,
                    category: req.body.category,
                    tags: req.body.tags,
                    thumbnail: req.body.thumbnail,
                    date: req.body.date,
                };

                const result = await articlesCollection.updateOne(
                    { _id: new ObjectId(id) },
                    { $set: updatedArticle }
                );

                if (result.matchedCount === 0) {
                    return res.status(404).send({
                        success: false,
                        message: "Article not found",
                    });
                }

                res.send({
                    success: true,
                    message: "Article updated successfully",
                });
            } catch (error) {
                console.error("Article update error:", error);
                res.status(500).send({
                    success: false,
                    message: "Failed to update article",
                });
            }
        });

        // Delete an article
        app.delete("/articles/:id", async (req, res) => {
            try {
                const id = req.params.id;
                const result = await articlesCollection.deleteOne({
                    _id: new ObjectId(id),
                });

                if (result.deletedCount === 0) {
                    return res.status(404).send({
                        success: false,
                        message: "Article not found",
                    });
                }

                await commentsCollection.deleteMany({ article_id: id });

                res.send({
                    success: true,
                    message: "Article deleted successfully",
                });
            } catch (error) {
                console.error("Article delete error:", error);
                res.status(500).send({
                    success: false,
                    message: "Failed to delete article",
                });
            }
        });

        // Get articles by logged-in user
        app.get("/my-articles/:email", async (req, res) => {
            try {
                const email = req.params.email;
                const result = await articlesCollection
                    .find({ author_email: email })
                    .sort({ _id: -1 })
                    .toArray();
                res.send(result);
            } catch (error) {
                console.error("My articles loading error:", error);
                res.status(500).send({
                    success: false,
                    message: "Failed to load your articles",
                });
            }
        });

        // Get comments of an article
        app.get("/articles/:id/comments", async (req, res) => {
            try {
                const articleId = req.params.id;
                const comments = await commentsCollection
                    .find({ article_id: articleId })
                    .sort({ created_at: -1 })
                    .toArray();
                res.send(comments);
            } catch (error) {
                console.error("Comments loading error:", error);
                res.status(500).send({
                    success: false,
                    message: "Failed to load comments",
                });
            }
        });

        // Add comment to an article
        app.post("/articles/:id/comments", async (req, res) => {
            try {
                const articleId = req.params.id;
                const commentData = {
                    article_id: articleId,
                    user_id: req.body.user_id,
                    user_name: req.body.user_name,
                    user_photo: req.body.user_photo,
                    comment: req.body.comment,
                    created_at: new Date(),
                };

                const result = await commentsCollection.insertOne(commentData);
                res.status(201).send({
                    success: true,
                    message: "Comment added successfully",
                    insertedId: result.insertedId,
                });
            } catch (error) {
                console.error("Comment creation error:", error);
                res.status(500).send({
                    success: false,
                    message: "Failed to add comment",
                });
            }
        });

        // Like / Unlike an article
        app.patch("/articles/:id/like", async (req, res) => {
            try {
                const articleId = req.params.id;
                const userId = req.body.user_id;

                if (!userId) {
                    return res.status(400).send({
                        success: false,
                        message: "User ID is required",
                    });
                }

                const article = await articlesCollection.findOne({
                    _id: new ObjectId(articleId),
                });

                if (!article) {
                    return res.status(404).send({
                        success: false,
                        message: "Article not found",
                    });
                }

                const likedBy = article.liked_by || [];
                const alreadyLiked = likedBy.includes(userId);

                if (alreadyLiked) {
                    await articlesCollection.updateOne(
                        { _id: new ObjectId(articleId) },
                        { $pull: { liked_by: userId }, $inc: { likes: -1 } }
                    );
                } else {
                    await articlesCollection.updateOne(
                        { _id: new ObjectId(articleId) },
                        { $addToSet: { liked_by: userId }, $inc: { likes: 1 } }
                    );
                }

                const updatedArticle = await articlesCollection.findOne({
                    _id: new ObjectId(articleId),
                });

                res.send({
                    success: true,
                    liked: !alreadyLiked,
                    likes: updatedArticle.likes || 0,
                });
            } catch (error) {
                console.error("Like error:", error);
                res.status(500).send({
                    success: false,
                    message: "Failed to update like",
                });
            }
        });

        // Get top contributors
        app.get("/top-contributors", async (req, res) => {
            try {
                const contributors = await articlesCollection
                    .aggregate([
                        {
                            $group: {
                                _id: "$author_email",
                                author_name: { $first: "$author_name" },
                                author_photo: { $first: "$author_photo" },
                                article_count: { $sum: 1 },
                            },
                        },
                        { $sort: { article_count: -1 } },
                        { $limit: 6 },
                    ])
                    .toArray();

                res.send(contributors);
            } catch (error) {
                console.error("Top contributors error:", error);
                res.status(500).send({
                    success: false,
                    message: "Failed to load contributors",
                });
            }
        });

        console.log("Database routes ready");
    } catch (error) {
        console.error("MongoDB connection error:", error);
    }
}

run().catch(console.dir);

app.listen(port, () => {
    console.log(`Server running on port ${port}`);
});