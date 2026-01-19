import { Client, GatewayIntentBits, PermissionsBitField, EmbedBuilder, SlashCommandBuilder, Routes } from "discord.js";
import { REST } from "@discordjs/rest";
import dotenv from "dotenv";
dotenv.config();

// ================= CONFIG =================
const CONFIG = {
    CLIENT_ID: process.env.CLIENT_ID,
    GUILD_ID: process.env.GUILD_ID,
    WELCOME_CHANNEL: process.env.WELCOME_CHANNEL,
    GAME_ROLE_ID: process.env.GAME_ROLE_ID,
    ALLOWED_CODE_ROLE: process.env.ALLOWED_CODE_ROLE,
    PREFIX: "!code",

    PRIVATE_GREETING: (user) => `
Welcome to **Legend Tag**, ${user.username}! 🎮🔥

This is the official server for our APK-method game.

Here you’ll find:
• Game updates
• Dev news
• Status reports
• Play requests
• Announcements

Use /status to check the game state  
Use !code to find players  

Have fun and welcome! 🚀
`
};

// ================= CLIENT =================
const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMembers,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent
    ]
});

// ================= STATUS =================
let gameStatus = {
    color: "yellow",
    message: "Game is currently under development. Expected return: Monday or Tuesday."
};

// ================= SLASH COMMANDS =================
const commands = [
    new SlashCommandBuilder().setName("status").setDescription("Check the current game status"),

    new SlashCommandBuilder()
        .setName("setstatus")
        .setDescription("Set the game status")
        .addStringOption(opt =>
            opt.setName("state")
                .setDescription("green, yellow, or red")
                .setRequired(true)
        )
        .addStringOption(opt =>
            opt.setName("message")
                .setDescription("Explanation for players")
                .setRequired(true)
        ),

    new SlashCommandBuilder()
        .setName("ban")
        .setDescription("Ban a user")
        .addUserOption(opt => opt.setName("user").setDescription("User to ban").setRequired(true))
        .addStringOption(opt => opt.setName("reason").setDescription("Reason").setRequired(true)),

    new SlashCommandBuilder()
        .setName("kick")
        .setDescription("Kick a user")
        .addUserOption(opt => opt.setName("user").setDescription("User to kick").setRequired(true))
        .addStringOption(opt => opt.setName("reason").setDescription("Reason").setRequired(true))
].map(cmd => cmd.toJSON());

const rest = new REST({ version: "10" }).setToken(process.env.TOKEN);

(async () => {
    try {
        await rest.put(
            Routes.applicationGuildCommands(CONFIG.CLIENT_ID, CONFIG.GUILD_ID),
            { body: commands }
        );
        console.log("Slash commands registered.");
    } catch (err) {
        console.error(err);
    }
})();

// ================= WELCOME =================
client.on("guildMemberAdd", async member => {
    const channel = member.guild.channels.cache.get(CONFIG.WELCOME_CHANNEL);

    const embed = new EmbedBuilder()
        .setTitle("Welcome to Legend Tag 👋")
        .setDescription("Use `/status` to see the game state.\nUse `!code` to find players.")
        .setColor(0x5865F2)
        .setThumbnail(member.user.displayAvatarURL())
        .setTimestamp();

    if (channel) channel.send({ embeds: [embed] });

    try {
        await member.send(CONFIG.PRIVATE_GREETING(member.user));
    } catch {
        console.log(`Could not DM ${member.user.tag}`);
    }
});

// ================= SLASH HANDLER =================
client.on("interactionCreate", async interaction => {
    if (!interaction.isCommand()) return;

    const { commandName } = interaction;

    if (commandName === "status") {
        const colors = {
            green: 0x57F287,
            yellow: 0xFEE75C,
            red: 0xED4245
        };

        const embed = new EmbedBuilder()
            .setTitle("🎮 Game Status")
            .setDescription(gameStatus.message)
            .setColor(colors[gameStatus.color] || 0xFEE75C)
            .addFields({ name: "State", value: gameStatus.color.toUpperCase() })
            .setTimestamp();

        return interaction.reply({ embeds: [embed] });
    }

    if (commandName === "setstatus") {
        if (!interaction.member.permissions.has(PermissionsBitField.Flags.Administrator)) {
            return interaction.reply({ content: "Admins only.", ephemeral: true });
        }

        const state = interaction.options.getString("state").toLowerCase();
        const message = interaction.options.getString("message");

        if (!["green", "yellow", "red"].includes(state)) {
            return interaction.reply({ content: "Use green, yellow, or red.", ephemeral: true });
        }

        gameStatus.color = state;
        gameStatus.message = message;

        return interaction.reply("Game status updated.");
    }

    if (commandName === "ban" || commandName === "kick") {
        if (!interaction.member.permissions.has(PermissionsBitField.Flags.ModerateMembers)) {
            return interaction.reply({ content: "No permission.", ephemeral: true });
        }

        const user = interaction.options.getUser("user");
        const reason = interaction.options.getString("reason");
        const member = await interaction.guild.members.fetch(user.id).catch(() => null);

        if (!member) return interaction.reply({ content: "User not found.", ephemeral: true });

        if (commandName === "ban") {
            await member.ban({ reason }).catch(() => {});
            return interaction.reply(`Banned ${user.tag}`);
        }

        if (commandName === "kick") {
            await member.kick(reason).catch(() => {});
            return interaction.reply(`Kicked ${user.tag}`);
        }
    }
});

// ================= !CODE SYSTEM =================
client.on("messageCreate", async message => {
    if (message.author.bot) return;
    if (!message.content.startsWith(CONFIG.PREFIX)) return;

    if (!message.member.roles.cache.has(CONFIG.ALLOWED_CODE_ROLE)) {
        return message.reply("You are not allowed to use this command.");
    }

    const args = message.content.split(" ").slice(1);
    if (!args.length) return message.reply("Provide a code.");

    const embed = new EmbedBuilder()
        .setTitle("🎮 Player Call")
        .setDescription(`**Host:** ${message.author}\n**Code:** \`${args.join(" ")}\``)
        .setColor(0x57F287)
        .setTimestamp();

    await message.channel.send({
        content: `<@&${CONFIG.GAME_ROLE_ID}>`,
        embeds: [embed]
    });
});

// ================= READY =================
client.once("ready", () => {
    console.log(`Logged in as ${client.user.tag}`);
    client.user.setActivity("Legend Tag | /status", { type: "PLAYING" });
});

client.login(process.env.TOKEN);
