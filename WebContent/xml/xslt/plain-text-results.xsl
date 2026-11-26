<?xml version="1.0" encoding="UTF-8"?>
<xsl:stylesheet version="1.0" xmlns:xsl="http://www.w3.org/1999/XSL/Transform">
    <xsl:output method="text" encoding="UTF-8"/>

    <xsl:template match="/">
        <xsl:text>REGISTRATION|MODULE|CA|EXAM|TOTAL|GRADE|STATUS&#10;</xsl:text>
        <xsl:for-each select="/resultsExport/students/student/modules/module">
            <xsl:value-of select="../../@regNumber"/>
            <xsl:text>|</xsl:text>
            <xsl:value-of select="@code"/>
            <xsl:text>|</xsl:text>
            <xsl:value-of select="caMark"/>
            <xsl:text>|</xsl:text>
            <xsl:value-of select="examMark"/>
            <xsl:text>|</xsl:text>
            <xsl:value-of select="total"/>
            <xsl:text>|</xsl:text>
            <xsl:value-of select="grade"/>
            <xsl:text>|</xsl:text>
            <xsl:value-of select="status"/>
            <xsl:text>&#10;</xsl:text>
        </xsl:for-each>
    </xsl:template>
</xsl:stylesheet>
