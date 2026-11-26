import java.io.File;

import javax.xml.XMLConstants;
import javax.xml.transform.stream.StreamSource;
import javax.xml.validation.Schema;
import javax.xml.validation.SchemaFactory;
import javax.xml.validation.Validator;

import org.xml.sax.ErrorHandler;
import org.xml.sax.SAXException;
import org.xml.sax.SAXParseException;

/**
 * Evidence tool for the ExamHub XSD stage.
 *
 * Usage:
 *   java XmlValidationDemo results.xsd results-export.xml invalid-results.xml
 */
public final class XmlValidationDemo {

    private XmlValidationDemo() {
        // Demo class.
    }

    public static void main(String[] args) throws Exception {
        if (args.length != 3) {
            throw new IllegalArgumentException(
                    "Expected: XmlValidationDemo <schema.xsd> <valid.xml> <invalid.xml>");
        }

        File schemaFile = new File(args[0]);
        SchemaFactory factory = SchemaFactory.newInstance(XMLConstants.W3C_XML_SCHEMA_NS_URI);
        factory.setFeature(XMLConstants.FEATURE_SECURE_PROCESSING, true);
        factory.setProperty(XMLConstants.ACCESS_EXTERNAL_DTD, "");
        factory.setProperty(XMLConstants.ACCESS_EXTERNAL_SCHEMA, "");

        Schema schema = factory.newSchema(schemaFile);

        System.out.println("SCHEMA=" + schemaFile.getName());
        validate(schema, new File(args[1]), "VALID");
        validate(schema, new File(args[2]), "INVALID");
    }

    private static void validate(Schema schema, File xmlFile, String expected) throws Exception {
        Validator validator = schema.newValidator();
        validator.setFeature(XMLConstants.FEATURE_SECURE_PROCESSING, true);
        validator.setProperty(XMLConstants.ACCESS_EXTERNAL_DTD, "");
        validator.setProperty(XMLConstants.ACCESS_EXTERNAL_SCHEMA, "");
        validator.setErrorHandler(new StrictErrorHandler());

        try {
            validator.validate(new StreamSource(xmlFile));
            System.out.println(expected + "_XML_ACCEPTED=" + xmlFile.getName());
        } catch (SAXParseException ex) {
            System.out.println(expected + "_XML_REJECTED=" + xmlFile.getName()
                    + " | line=" + ex.getLineNumber()
                    + " | column=" + ex.getColumnNumber()
                    + " | reason=" + ex.getMessage());
        }
    }

    private static final class StrictErrorHandler implements ErrorHandler {
        @Override
        public void warning(SAXParseException exception) throws SAXException {
            throw exception;
        }

        @Override
        public void error(SAXParseException exception) throws SAXException {
            throw exception;
        }

        @Override
        public void fatalError(SAXParseException exception) throws SAXException {
            throw exception;
        }
    }
}
