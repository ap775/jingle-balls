// Developed by Cosmin
// Ping on join — channels that get a short ping of each new member (deleted after 5 seconds).

const { DataTypes } = require('sequelize');
const BaseModel = require('../BaseModel');

class PingOnJoinChannel extends BaseModel {
    static init(sequelize) {
        super.init(
            {
                id:        { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
                guildId:   { type: DataTypes.STRING, allowNull: false },
                channelId: { type: DataTypes.STRING, allowNull: false },
            },
            {
                sequelize,
                modelName: 'PingOnJoinChannel',
                tableName: 'ping_on_join_channels',
                timestamps: true,
                indexes: [{ unique: true, fields: ['guildId', 'channelId'], name: 'ping_on_join_channels_unique' }],
            }
        );
        return this;
    }
}

module.exports = PingOnJoinChannel;
